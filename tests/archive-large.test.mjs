import { test } from "node:test";
import assert from "node:assert/strict";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, stat, statfs, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { startTestApp } from "./backend.mjs";

// Chạy riêng vì cần khoảng 3 GiB trống trong thư mục tạm. Mọi tệp đều nằm trong giải thử.
test("Xuất và nhập lại JSON vượt giới hạn cũ 1.000.000.000 byte", async (t) => {
  const app = await startTestApp();
  t.after(() => app.close());
  const dir = dirname(app.dbPath);
  const disk = await statfs(dir);
  assert.ok(disk.bavail * disk.bsize > 3 * 1024 ** 3, "Cần ít nhất 3 GiB trống trên ổ tạm");
  const api = app.origin + "/api/";
  const login = await fetch(api + "admin-auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: app.username, password: app.password }),
  });
  assert.equal(login.status, 200);
  const headers = { Authorization: "Bearer " + (await login.json()).token };
  const photos = join(dir, "wwwroot", "uploads", "athletes");
  await mkdir(photos, { recursive: true });
  const payload = Buffer.alloc(5 * 1024 ** 2);
  for (let i = 0; i < 144; i++) {
    payload.fill(i);
    await writeFile(join(photos, i + ".png"), payload);
  }
  const path = join(dir, "giai-lon.json");
  const archive = api + "admin/du-lieu";
  const download = await fetch(archive, { headers });
  assert.equal(download.status, 200);
  await pipeline(Readable.fromWeb(download.body), createWriteStream(path));
  const { size } = await stat(path);
  assert.ok(size > 1_000_000_000);
  t.diagnostic("Kích thước tệp JSON " + size + " byte");
  assert.equal((await fetch(api + "admin/reset-all", { method: "DELETE", headers })).status, 204);
  assert.deepEqual(await readdir(photos).catch(e => e.code === "ENOENT" ? [] : Promise.reject(e)), []);
  const restore = await fetch(archive, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json", "Content-Length": String(size) },
    body: createReadStream(path), duplex: "half",
  });
  assert.equal(restore.status, 204, await restore.text());
  assert.equal((await readdir(photos)).length, 144);
  for (let i = 0; i < 144; i++)
    assert.ok((await readFile(join(photos, i + ".png"))).equals(payload.fill(i)), "Sai dữ liệu tệp ảnh " + i);
});

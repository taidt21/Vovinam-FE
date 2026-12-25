import { spawn, spawnSync, execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { createInterface } from "node:readline";
import firebirdKit from "../../vovinam-backend/scripts/firebird-kit.cjs";

// Luôn dùng bản sao độc lập. Không nhận địa chỉ máy chủ hoặc đường dẫn DB bên ngoài.
export async function startTestApp() {
  const project = fileURLToPath(
    new URL("../../vovinam-backend/vovinam-backend.csproj", import.meta.url),
  );
  const dir = mkdtempSync(join(tmpdir(), "vovinam-test-"));
  let child;
  const password = randomUUID();
  const username = "admin-test";
  const key = randomUUID() + randomUUID();
  async function stop(signal = "SIGTERM") {
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill(signal);
      await exited;
    }
  }
  async function close() {
    await stop();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
  async function launch() {
    child = spawn(
      "dotnet",
      [
        join(dir, "vovinam-backend.dll"),
        "--urls",
        "http://127.0.0.1:0",
        "--contentRoot",
        dir,
        "--webroot",
        join(dir, "wwwroot"),
        "--LaunchBrowser=false",
      ],
      {
        cwd: dir,
        stdio: ["ignore", "pipe", "inherit"],
        env: {
          ...process.env,
          ASPNETCORE_ENVIRONMENT: "Development",
          DOTNET_ENVIRONMENT: "Development",
          Jwt__Key: key,
          AdminAuth__Username: username,
          AdminAuth__Password: password,
          Logging__LogLevel__Default: "Warning",
          "Logging__LogLevel__Microsoft.Hosting.Lifetime": "Information",
        },
      },
    );
    const origin = await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(Error("Backend chưa khởi động sau 45 giây.")),
        45000,
      );
      const lines = createInterface({ input: child.stdout });
      lines.on("line", (line) => {
        const match = line.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        } else if (/fail:|Unhandled exception/.test(line)) {
          // Các ca từ chối sai sân và phiên cũ cũng được Hub ghi ở mức Error.
          console.error(line);
        }
      });
      child.once("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      child.once("exit", (code) => {
        clearTimeout(timeout);
        reject(Error("Backend dừng với mã " + code));
      });
    });
    return origin;
  }

  try {
    execFileSync(
      "dotnet",
      ["publish", project, "-c", "Release", "--no-self-contained", "-o", dir],
      { stdio: "inherit" },
    );
    const dbPath = join(dir, "vovinam.fdb");
    if (existsSync(dbPath)) throw Error("Thư mục kiểm thử phải dùng DB mới.");
    const kit = join(dir, "firebird");
    firebirdKit.unpackFirebird(kit);
    // Cho phép isql mở cùng tệp khi máy chủ đang chạy. Bản phát hành vẫn giữ tệp riêng.
    appendFileSync(join(kit, "firebird.conf"), "ServerMode = Classic\r\n");
    const app = {
      origin: await launch(),
      dbPath,
      // Chạy lệnh SQL thẳng trên DB tạm, trả về nội dung isql in ra. Lệnh lỗi thì ném lỗi.
      sql(script) {
        const result = spawnSync(
          join(kit, process.platform === "win32" ? "isql.exe" : "bin/isql"),
          ["-q", "-b", "-user", "SYSDBA", "-ch", "UTF8", dbPath],
          { input: script + "\nCOMMIT;\n", encoding: "utf8", env: { ...process.env, FIREBIRD: kit }, timeout: 20000 },
        );
        if (result.error) throw result.error;
        if (result.status !== 0 || result.stderr) throw Error("isql: " + result.stderr + result.stdout);
        return result.stdout;
      },
      close,
      username,
      password,
      async restart(whileStopped) {
        // Mô phỏng máy chủ dừng đột ngột. Chỉ dùng DB và tiến trình con tạm.
        await stop("SIGKILL");
        if (whileStopped) await whileStopped();
        app.origin = await launch();
      },
    };
    return app;
  } catch (error) {
    await close();
    throw error;
  }
}

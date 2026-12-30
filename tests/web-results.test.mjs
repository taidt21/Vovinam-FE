import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { startTestApp } from "./backend.mjs";

const KEY = "khoa-ky-dung-cho-bai-kiem-tra-0123456789";
const PATH = "/wp-json/vectorsport/v1/ket-qua";
const PAGE = "https://vidu.vn/ket-qua-truc-tiep/";
const accept = () => [200, { daNhan: true, trang: PAGE }];

// Đọc gói như trang web: chữ ký sai thì không nhận.
function open(text) {
  const { duLieu, chuKy } = JSON.parse(text);
  assert.equal(chuKy, createHmac("sha256", KEY).update(duLieu).digest("hex"), "Sai chữ ký");
  return JSON.parse(duLieu);
}

test("Tự gửi kết quả lên web, tự gửi lại khi mất mạng và không gửi nhầm giải", async (t) => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (done, label, seconds = 12) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(50)) {
      const value = await done();
      if (value) return value;
    }
    assert.fail(`Quá ${seconds} giây chưa xong: ${label}`);
  };

  // Web giả nhận kết quả. answer quyết định web trả lời thế nào.
  const received = [];
  let answer = accept;
  const web = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    received.push({ method: request.method, url: request.url, text: Buffer.concat(chunks).toString() });
    const [status, body] = answer(received.at(-1));
    response.writeHead(status, { "Content-Type": typeof body === "string" ? "text/html" : "application/json" });
    response.end(typeof body === "string" ? body : JSON.stringify(body));
  });
  const listen = async (port) => {
    web.listen(port, "127.0.0.1");
    await once(web, "listening");
    return web.address().port;
  };
  const port = await listen(0);
  const code = `http://127.0.0.1:${port}${PATH}#${KEY}`;

  const app = await startTestApp();
  const hubs = [];
  t.after(async () => {
    try {
      web.closeAllConnections();
      web.close();
      await Promise.all(hubs.map((hub) => hub.stop()));
    } finally {
      await app.close();
    }
  });
  let token;
  const call = async (method, path, data, auth = token, device) => {
    const response = await fetch(app.origin + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(auth ? { Authorization: "Bearer " + auth } : {}),
        ...(device ? { "X-Judge-Device": device } : {}),
      },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    return { status: response.status, text: await response.text() };
  };
  const api = async (method, path, data, expected, auth = token, device) => {
    const { status, text } = await call(method, path, data, auth, device);
    assert.ok(expected ? status === expected : status < 300, [method, path, status, text.slice(0, 300)].join(" "));
    return /^[[{]/.test(text) ? JSON.parse(text) : text;
  };
  const link = "admin/ket-qua-web";
  const status = () => api("GET", link);
  // Gói mới nhất kể từ lúc gọi thỏa điều kiện.
  const next = (match, label, seconds) => {
    const from = received.length;
    return until(() => received.slice(from).map((r) => open(r.text)).find(match), label, seconds);
  };
  const quiet = async (label) => {
    const from = received.length;
    await sleep(4000); // Có thay đổi thì 2 giây sau là gửi.
    assert.equal(received.length, from, label);
  };

  const login = (username, password) => api("POST", "admin-auth/login", { username, password }, 200, null);
  token = (await login(app.username, app.password)).token;
  const tournament = { ten: "Giải  thử ", soSan: 1, cuaSoDongThuanGiay: 1.5, tieuDeThe: "V",
    heSoVang: 5, heSoBac: 3, heSoDong: 1 };
  assert.match(await api("PUT", link, { maKetNoi: code }, 409), /Chưa có giải/);
  await api("PUT", "tournament", tournament);
  const clerk = { username: "thuky", password: "matkhau8", tenHienThi: "Thư ký", courtId: "c1" };
  await api("POST", "ban-thu-ky-accounts", clerk);
  const clerkToken = (await login(clerk.username, clerk.password)).token;
  for (const [method, path] of [["GET", link], ["PUT", link], ["DELETE", link], ["POST", link + "/gui-lai"], ["GET", link + "/tep"]]) {
    const body = method === "PUT" ? { maKetNoi: code } : undefined;
    await api(method, path, body, 403, clerkToken);
    await api(method, path, body, 401, null);
  }
  const { web: noWeb, bat } = await status();
  assert.deepEqual([noWeb, bat], [null, false]);
  await api("GET", link + "/tep", undefined, 409);
  for (const bad of [undefined, "", "abc", "https://vidu.vn/", "https://vidu.vn/a#ngan", "ftp://vidu.vn/a#" + KEY, KEY])
    assert.match(await api("PUT", link, { maKetNoi: bad }, 400), /Mã kết nối chưa đúng/);
  t.diagnostic("Chỉ BTC được bật, mã sai thì báo ngay");

  const event = (ten, loai, extra = {}) => api("POST", "events",
    { ten, loai, gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", ...extra });
  const fight = await event("", "doi_khang", { hangCan: 45 });
  const solo = await event("Long hổ quyền", "quyen");
  const group = await event("Võ nhạc", "quyen", { hinhThucThi: "doi", nhomTuoi: 0 });
  await event("Nội dung không ai đăng ký", "quyen");
  const teams = [];
  for (const ten of ["Đoàn Đà Nẵng", "Đoàn An Giang"]) teams.push(await api("POST", "dashboard/teams", { ten }));
  const people = [];
  for (const [i, hoTen] of ["Nguyễn An", "Trần Bình", "Lê Chi", "Phạm Dũng"].entries())
    people.push((await api("POST", "dashboard/athletes", { hoTen, namSinh: 2006, gioiTinh: "nam", nhomTuoi: 1,
      teamId: teams[i % 2].id, eventIds: [fight.id, group.id, ...(i < 2 ? [solo.id] : [])] })).id);
  const [an, binh, chi, dung] = people;
  const [semi1, semi2, final] = [randomUUID(), randomUUID(), randomUUID()];
  const semi = (id, red, blue, nextMatchSlot) =>
    ({ id, athleteRedId: red, athleteBlueId: blue, nextMatchId: final, nextMatchSlot, vong: "Bán kết" });
  await api("PUT", "matches/by-event/" + fight.id,
    [semi(semi1, an, binh, "do"), semi(semi2, chi, dung, "xanh"), { id: final, vong: "Chung kết" }]);
  const draw = async (id, list) => api("PUT", "performance-orders/by-event/" + id, list.map((x, thuTu) => ({ ...x, thuTu })));
  await draw(solo.id, [{ athleteId: an }, { athleteId: binh }]);
  await draw(group.id, teams.map((team) => ({ teamId: team.id })));
  assert.equal(received.length, 0, "Chưa bật thì không gửi gì");

  const waiting = next(() => true, "Gửi lần đầu ngay sau khi bật");
  await api("PUT", link, { maKetNoi: "  " + code + "\n" }, 204);
  const first = await waiting;
  assert.deepEqual([received.at(-1).method, received.at(-1).url], ["POST", PATH]);
  assert.equal(first.moiBat, true);
  assert.ok(Math.abs(first.soHieu - Date.now()) < 10000);
  const { giai, heSo, doan, tongSap, noiDung } = first.ketQua;
  assert.deepEqual([giai, heSo, doan], ["Giải thử", { vang: 5, bac: 3, dong: 1 }, ["Đoàn An Giang", "Đoàn Đà Nẵng"]]);
  assert.deepEqual(tongSap, []);
  const brief = (list) => list.map((e) => [e.nhom, e.loai, e.trangThai, e.xong, e.tong]);
  assert.deepEqual(brief(noiDung), [
    ["Nhóm tuổi hỗn hợp", "quyen", "chua_thi", 0, 2],
    ["Nhóm tuổi 1", "quyen", "chua_thi", 0, 2],
    ["Nhóm tuổi 1", "doi_khang", "chua_thi", 0, 3],
  ]);
  assert.deepEqual(noiDung[0].nguoi.map((p) => [p.ten, doan[p.doan], p.tinhTrang, p.ketQua]), [
    ["Lê Chi, Nguyễn An", "Đoàn Đà Nẵng", "cho", "Chưa thi"],
    ["Phạm Dũng, Trần Bình", "Đoàn An Giang", "cho", "Chưa thi"],
  ]);
  assert.ok(noiDung[2].nguoi.every((p) => p.tinhTrang === "cho" && p.ketQua === "Chờ thi bán kết"));
  const connected = await until(async () => (await status()).guiLuc && status(), "Ghi nhận đã gửi");
  assert.deepEqual([connected.web, connected.bat, connected.giaiKhac, connected.loi, connected.canhBao, connected.trang],
    ["127.0.0.1", true, false, null, false, PAGE]);
  await quiet("Không có gì mới thì không gửi lại");
  t.diagnostic("Bật là gửi ngay toàn bộ tình hình hiện tại");

  // Tình hình của một người trong nội dung đối kháng: [tình trạng, kết quả, huy chương].
  const fighter = (pack, name) => {
    const { tinhTrang, ketQua, huyChuong } = pack.ketQua.noiDung.at(-1).nguoi.find((p) => p.ten === name);
    return [tinhTrang, ketQua, huyChuong];
  };
  const finish = (id, winner) =>
    api("PUT", "matches/" + id + "/finish", { nguoiThangId: winner, lyDoKetThuc: "thang_diem", courtId: null });
  let coming = next((p) => p.ketQua.noiDung.at(-1).xong === 1, "Gửi sau khi chốt trận", 6);
  await finish(semi1, an);
  let pack = await coming;
  assert.equal(pack.moiBat, false);
  assert.equal(pack.nguon, first.nguon);
  assert.ok(pack.soHieu > first.soHieu);
  assert.deepEqual(fighter(pack, "Nguyễn An"), ["con", "Vào chung kết", undefined]);
  assert.deepEqual(fighter(pack, "Trần Bình"), ["xong", "Dừng ở bán kết", undefined]);
  assert.deepEqual(fighter(pack, "Lê Chi"), ["cho", "Chờ thi bán kết", undefined]);
  t.diagnostic("Chốt trận xong là web có kết quả, không cần thao tác gì");

  // Chấm một lượt quyền qua đúng đường của bàn thư ký và máy giám định.
  const judges = [];
  for (let i = 1; i <= 5; i++) {
    const { id } = await api("POST", "trong-tai", { hoTen: "Giám định bí mật " + i, thuTuGiamDinh: i, courtId: "c1" });
    judges.push({ id, device: (await api("POST", "trong-tai/" + id + "/chon", {}, 200, null)).maThietBi });
  }
  const hub = new HubConnectionBuilder().withUrl(app.origin + "/hubs/match", { accessTokenFactory: () => clerkToken })
    .configureLogging(LogLevel.None).build();
  hubs.push(hub);
  let live;
  hub.on("CourtSnapshot", (_, s) => { live = s.quyenState; });
  hub.on("QuyenStateUpdated", (_, s) => { live = s; });
  await hub.start();
  await hub.invoke("SyncTournament", null);
  await hub.invoke("JoinCourt", "c1");
  await hub.invoke("SetActiveMode", "c1", "quyen");
  const orders = await api("GET", "performance-orders");
  const perform = async (who, marks) => {
    const entry = { eventId: solo.id, athleteId: who, teamId: null };
    const turn = { ...entry, orderId: orders.find((o) => o.eventId === solo.id && o.athleteId === who).id, courtId: "c1" };
    await hub.invoke("PublishQuyenState", "c1", { ...turn, trangThai: "cho_bat_dau" });
    await hub.invoke("PublishQuyenState", "c1", { ...turn, trangThai: "da_ket_thuc", expected: live });
    for (const [i, diem] of marks.entries())
      await api("PUT", "quyen-judge-scores",
        { ...turn, giamKhaoId: judges[i].id, tenGiamKhao: "Giám định bí mật " + (i + 1), diem }, 200, null, judges[i].device);
    await api("PUT", "quyen-judge-scores/lock", entry, 204, clerkToken);
    const done = { ...entry, courtId: "c1", capNhatLuc: live.capNhatLuc, lyDo: "hoan_thanh" };
    await api("POST", "quyen-luot-hoan-thanh", done, 204, clerkToken);
    await api("POST", "quyen-luot-hoan-thanh/release", done, undefined, clerkToken);
  };
  const row = (p) => [p.ten, p.tinhTrang, p.ketQua, p.huyChuong, p.diem];
  coming = next((p) => p.ketQua.noiDung[1].xong === 1, "Gửi sau lượt quyền thứ nhất", 6);
  await perform(an, [7, 8.11, 8.14, 8.25, 9.9]);
  assert.deepEqual((await coming).ketQua.noiDung[1].nguoi.map(row), [
    ["Nguyễn An", "con", "Chờ xếp hạng", undefined, 24.5],
    ["Trần Bình", "cho", "Chưa thi", undefined, undefined],
  ]);
  coming = next((p) => p.ketQua.noiDung[1].trangThai === "xong", "Gửi sau khi xếp hạng quyền", 6);
  await perform(binh, [9, 9, 9, 9, 9]);
  pack = await coming;
  assert.deepEqual(pack.ketQua.noiDung[1].nguoi.map(row), [
    ["Nguyễn An", "xong", "Huy chương bạc", 2, 24.5],
    ["Trần Bình", "xong", "Huy chương vàng", 1, 27],
  ]);
  const table = (p) => p.ketQua.tongSap.map((r) => [p.ketQua.doan[r.doan], r.vang, r.bac, r.dong, r.diem]);
  assert.deepEqual(table(pack), [["Đoàn An Giang", 1, 0, 0, 5], ["Đoàn Đà Nẵng", 0, 1, 0, 3]]);
  coming = next((p) => p.ketQua.noiDung[0].xong === 1, "Gửi sau khi một đội bị loại", 6);
  await api("POST", "quyen-luot-hoan-thanh",
    { eventId: group.id, teamId: teams[0].id, athleteId: null, courtId: null, lyDo: "chan_thuong" }, 204);
  assert.equal((await coming).ketQua.noiDung[0].nguoi[0].ketQua, "Không xếp hạng");
  t.diagnostic("Lượt quyền hiện điểm ngay, đủ lượt thì có huy chương và tổng sắp");

  // Trang web là công khai: không để lộ thông tin riêng của VĐV và giám định.
  for (const { text } of received)
    assert.doesNotMatch(text, /2006|namSinh|bí mật|giamKhao|điểm|chan_thuong|chấn thương/i);
  t.diagnostic("Không gửi năm sinh, tên và điểm của từng giám định, lý do dừng thi");

  // Trang chặn của hosting hoặc trang đăng nhập Wi-Fi cũng trả lời mã 200, không được coi là đã gửi.
  const { guiLuc } = await until(async () => { const s = await status(); return !s.loi && s; }, "Đang gửi được");
  answer = () => [200, "<html>Vui lòng đăng nhập mạng</html>"];
  await finish(semi2, chi);
  const strange = await until(async () => { const s = await status(); return s.loi && s; }, "Báo web trả lời lạ");
  assert.match(strange.loi, /không phải từ chức năng nhận kết quả của 127\.0\.0\.1/);
  assert.ok(strange.loiTu && strange.bat && !strange.canhBao);
  // Mất mạng hẳn: việc chấm vẫn chạy, có mạng lại thì tự gửi dù không ai bấm gì.
  web.closeAllConnections();
  await new Promise((resolve) => web.close(resolve));
  const started = Date.now();
  await finish(final, an);
  assert.ok(Date.now() - started < 3000, "Chốt trận không được chờ mạng");
  const offline = await until(async () => { const s = await status(); return /Chưa tới được/.test(s.loi) && s; },
    "Báo mất mạng", 40);
  assert.deepEqual([offline.loiTu, offline.guiLuc], [strange.loiTu, guiLuc], "Tính từ lần lỗi đầu tiên");
  answer = accept;
  coming = next((p) => p.ketQua.noiDung.at(-1).trangThai === "xong", "Tự gửi lại khi có mạng", 40);
  await listen(port);
  pack = await coming;
  assert.deepEqual(["Nguyễn An", "Lê Chi", "Trần Bình", "Phạm Dũng"].map((name) => fighter(pack, name)), [
    ["xong", "Huy chương vàng", 1], ["xong", "Huy chương bạc", 2],
    ["xong", "Huy chương đồng", 3], ["xong", "Huy chương đồng", 3],
  ]);
  assert.deepEqual(table(pack), [["Đoàn Đà Nẵng", 1, 2, 0, 11], ["Đoàn An Giang", 1, 0, 2, 7]]);
  assert.deepEqual(pack.ketQua.noiDung.at(-1).tran.map((m) =>
    [m.vong, ...[m.do, m.xanh].map((i) => pack.ketQua.noiDung.at(-1).nguoi[i].ten), m.doThang]).sort(), [
    ["Bán kết", "Lê Chi", "Phạm Dũng", true],
    ["Bán kết", "Nguyễn An", "Trần Bình", true],
    ["Chung kết", "Nguyễn An", "Lê Chi", true],
  ]);
  // Chung kết cả hai cùng bị loại: không bên nào thắng, web không được biết lý do.
  const revise = (expectedWinnerId, expectedReason, winnerId, reason) =>
    api("PUT", "matches/" + final + "/result-revision", { action: "edit", expectedWinnerId, expectedReason, winnerId, reason }, 204);
  const finalWinner = (p) => p.ketQua.noiDung.at(-1).tran.find((m) => m.vong === "Chung kết")?.doThang;
  coming = next((p) => finalWinner(p) === undefined, "Gửi chung kết không có người thắng", 20);
  await revise(an, "thang_diem", null, "hai_ben_bi_loai");
  pack = await coming;
  assert.deepEqual(["Nguyễn An", "Lê Chi"].map((name) => fighter(pack, name)), [
    ["xong", "Huy chương bạc", 2], ["xong", "Huy chương bạc", 2],
  ]);
  assert.doesNotMatch(JSON.stringify(pack), /bi_loai|bị loại/);
  coming = next((p) => finalWinner(p) === true, "Gửi lại sau khi sửa", 20);
  await revise(null, "hai_ben_bi_loai", an, "thang_diem");
  pack = await coming;
  await until(async () => (await status()).loi === null, "Hết báo lỗi");
  t.diagnostic("Mất mạng không ảnh hưởng việc chốt trận, có mạng lại là web đủ kết quả");

  // Đồng hồ máy này chậm hơn lần gửi trước, ví dụ sau khi đổi máy.
  const ahead = Date.now() + 3600_000;
  answer = ({ text }) => open(text).soHieu > ahead ? accept()
    : [409, { code: "vs_cu_hon", message: "Web đã có kết quả mới hơn.", data: { status: 409, soHieu: ahead } }];
  coming = next((p) => p.soHieu > ahead, "Gửi tiếp bằng số hiệu mới hơn", 8);
  await api("POST", link + "/gui-lai", {}, 204);
  assert.equal((await coming).soHieu, ahead + 1);
  await until(async () => (await status()).loi === null, "Không báo lỗi vì số hiệu");

  // Khởi động lại thì vẫn đang bật và gửi lại từ máy cũ.
  coming = next(() => true, "Gửi lại sau khi khởi động");
  answer = accept;
  await app.restart();
  const resumed = await coming;
  assert.deepEqual([resumed.nguon, resumed.moiBat, resumed.ketQua], [first.nguon, false, pack.ketQua]);
  t.diagnostic("Đồng hồ sai hoặc khởi động lại máy chủ vẫn tự gửi tiếp");

  // Chép cả thư mục phần mềm sang máy dự phòng rồi mở lên: không đưa kết quả cũ đè lên web.
  const saved = join(dirname(app.dbPath), "web-results.json");
  const original = readFileSync(saved, "utf8");
  const copied = original.replace(/"Machine":"[^"]+"/, '"Machine":"MAY-DU-PHONG"');
  assert.notEqual(copied, original);
  await app.restart(() => writeFileSync(saved, copied));
  await quiet("Máy dự phòng chưa bật thì không gửi");
  const spare = await status();
  assert.deepEqual([spare.web, spare.bat, spare.giaiKhac], ["127.0.0.1", false, false]);
  await app.restart(() => writeFileSync(saved, original));
  await until(async () => (await status()).guiLuc, "Máy chính vẫn tự gửi tiếp");
  t.diagnostic("Bản chép sang máy khác không tự gửi");

  // Tệp tải về dùng được như gói tự gửi.
  const file = open((await call("GET", link + "/tep")).text);
  assert.deepEqual([file.nguon, file.ketQua], [first.nguon, pack.ketQua]);
  assert.ok(file.soHieu > resumed.soHieu);

  // BTC bật ở máy khác: máy này tự tắt, không tranh nhau.
  answer = () => [409, { code: "vs_may_khac", message: "Web đang nhận kết quả từ máy khác.", data: { status: 409 } }];
  await api("POST", link + "/gui-lai", {}, 204);
  const replaced = await until(async () => { const s = await status(); return !s.bat && s; }, "Tự tắt khi có máy khác");
  assert.deepEqual([replaced.web, replaced.giaiKhac, replaced.loi], ["127.0.0.1", false, "Web đang nhận kết quả từ máy khác."]);
  answer = accept;
  await api("PUT", "tournament", { ...tournament, ten: "Giải đổi tên" });
  await quiet("Đã tắt thì có thay đổi cũng không gửi");
  coming = next(() => true, "Bật lại bằng mã đã lưu");
  await api("PUT", link, {}, 204);
  const again = await coming;
  assert.deepEqual([again.moiBat, again.ketQua.giai], [true, "Giải đổi tên"]);
  assert.notEqual(again.nguon, first.nguon);
  await until(async () => (await status()).guiLuc, "Ghi nhận đã gửi sau khi bật lại");
  await api("DELETE", link, undefined, 204);
  assert.deepEqual([(await status()).bat, (await status()).web], [false, "127.0.0.1"]);
  await api("PUT", link, {}, 204);
  await until(async () => (await status()).guiLuc, "Bật lại sau khi tắt");
  t.diagnostic("Chỉ máy bật sau cùng được gửi, tắt và bật lại không cần dán mã");

  // Đặt lại giải để làm giải sau: kết quả đang hiện trên web phải còn nguyên.
  await api("DELETE", "admin/reset-all", undefined, 204);
  await api("PUT", "tournament", { ...tournament, ten: "Giải sau" });
  await quiet("Đặt lại giải thì không gửi giải mới đè lên giải cũ");
  const other = await status();
  assert.deepEqual([other.bat, other.giaiKhac, other.web, other.canhBao], [false, true, "127.0.0.1", false]);
  coming = next(() => true, "Bật cho giải mới");
  await api("PUT", link, {}, 204);
  assert.deepEqual((await coming).ketQua, { giai: "Giải sau", heSo, doan: [], tongSap: [], noiDung: [] });
  t.diagnostic("Đổi giải thì ngừng gửi đến khi BTC bật lại");
});

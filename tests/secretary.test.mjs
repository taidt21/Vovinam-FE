import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmodSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { startTestApp } from "./backend.mjs";

test("Nghiệp vụ bàn thư ký: nhắc nhở, y tế, hiệp phụ, gán sân và VĐV ở hai sân", async (t) => {
  const app = await startTestApp();
  const hubs = [];
  t.after(async () => {
    try {
      await Promise.all(hubs.map((hub) => hub.stop()));
    } finally {
      await app.close();
    }
  });
  let token;
  const api = async (method, path, data, expected, auth = token) => {
    const response = await fetch(app.origin + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const text = await response.text();
    assert.ok(expected ? response.status === expected : response.ok,
      [method, path, response.status, text.slice(0, 300)].join(" "));
    return text && response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  };
  const login = (username, password, expected) =>
    api("POST", "admin-auth/login", { username, password }, expected, null);
  token = (await login(app.username, app.password)).token;
  await api("PUT", "tournament", { ten: "Giải thử", soSan: 2, cuaSoDongThuanGiay: 1.5, tieuDeThe: "V" });

  const account = { username: "thuky", password: "matkhau8", tenHienThi: "Thư ký" };
  for (const courtId of [undefined, null, ""])
    await api("POST", "ban-thu-ky-accounts", { ...account, courtId }, 400);
  const { id: accountId } = await api("POST", "ban-thu-ky-accounts", { ...account, courtId: "c1" });
  await api("PUT", "ban-thu-ky-accounts/" + accountId, { tenHienThi: "Thư ký", courtId: null }, 400);
  await login(account.username, account.password, 200);
  // Tài khoản tạo từ bản cũ có thể còn trống sân.
  await app.restart(() => app.sql(`
    UPDATE "BanThuKyAccounts" SET "CourtId" = NULL;
    CREATE TABLE TEST_FAIL (KIND INTEGER);
    CREATE EXCEPTION TEST_FAILURE 'test write failure';
    COMMIT;
    SET TERM ^ ;
    CREATE TRIGGER FAIL_SNAPSHOT FOR "MatchLiveSnapshots" BEFORE UPDATE AS
    BEGIN
      IF (EXISTS(SELECT 1 FROM TEST_FAIL)) THEN EXCEPTION TEST_FAILURE;
    END^
    SET TERM ; ^`));
  assert.match(await login(account.username, account.password, 403), /chưa được gán sân/);
  await api("PUT", "ban-thu-ky-accounts/" + accountId, { tenHienThi: "Thư ký", courtId: "c1" }, 204);
  const clerkToken = (await login(account.username, account.password)).token;
  t.diagnostic("Tài khoản thư ký phải được gán sân mới tạo và đăng nhập được");

  const event = (ten, loai, extra = {}) => api("POST", "events",
    { ten, loai, gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", ...extra });
  const [e1, e2] = [await event("ĐK 45", "doi_khang", { hangCan: 45 }), await event("ĐK 48", "doi_khang", { hangCan: 48 })];
  const solo = await event("Quyền cá nhân", "quyen");
  const group = await event("Quyền đồng đội", "quyen", { hinhThucThi: "doi", nhomTuoi: 0 });
  const [teamA, teamB] = [await api("POST", "dashboard/teams", { ten: "Đoàn A" }), await api("POST", "dashboard/teams", { ten: "Đoàn B" })];
  const athlete = async (hoTen, team, events) => (await api("POST", "dashboard/athletes",
    { hoTen, namSinh: 2006, gioiTinh: "nam", nhomTuoi: 1, teamId: team.id, eventIds: events.map((e) => e.id) })).id;
  const an = await athlete("An", teamA, [e1, solo, group]);
  const dung = await athlete("Dũng", teamA, [e2]);
  const binh = await athlete("Bình", teamB, [e1]);
  const chi = await athlete("Chi", teamB, [e2, solo]);
  const [m1, m2] = [randomUUID(), randomUUID()];
  await api("PUT", "matches/by-event/" + e1.id, [{ id: m1, athleteRedId: an, athleteBlueId: binh, vong: "Chung kết" }]);
  await api("PUT", "matches/by-event/" + e2.id, [{ id: m2, athleteRedId: dung, athleteBlueId: chi, vong: "Chung kết" }]);
  // Dữ liệu cũ, bốc thăm trước khi có quy định mỗi VĐV chỉ thi một hạng cân.
  app.sql(`UPDATE "Matches" SET "AthleteRedId"=CHAR_TO_UUID('${an}') WHERE "Id"=CHAR_TO_UUID('${m2}');`);
  const soloOrders = await api("PUT", "performance-orders/by-event/" + solo.id,
    [an, chi].map((athleteId, thuTu) => ({ athleteId, thuTu })));
  await api("PUT", "performance-orders/by-event/" + group.id, [{ teamId: teamA.id, thuTu: 0 }]);
  const move = { hoTen: "An", namSinh: 2006, gioiTinh: "nam", nhomTuoi: 1,
    teamId: teamB.id, eventIds: [e1.id, solo.id, group.id] };
  assert.match(await api("PUT", "dashboard/athletes/" + an, move, 409), /chuyển đoàn/);
  assert.equal((await api("GET", "dashboard/athletes")).find(a => a.id === an).teamId, teamA.id);
  await api("PUT", "dashboard/athletes/" + an, { ...move, teamId: teamA.id }, 204);
  t.diagnostic("Khóa chuyển đoàn khi đã bốc thăm đồng đội, vẫn cho lưu hồ sơ cùng đoàn");

  const connect = async (jwt, court) => {
    const hub = new HubConnectionBuilder().withUrl(app.origin + "/hubs/match", { accessTokenFactory: () => jwt })
      .configureLogging(LogLevel.None).build();
    hubs.push(hub);
    const seen = { match: null, quyen: null, log: [] };
    hub.on("CourtSnapshot", (_, s) => Object.assign(seen, { match: s.matchState, quyen: s.quyenState }));
    hub.on("MatchStateUpdated", (_, s) => { seen.match = s; });
    hub.on("QuyenStateUpdated", (_, s) => { seen.quyen = s; });
    hub.on("LogEntryAdded", (_, entry) => seen.log.push(entry));
    await hub.start();
    await hub.invoke("SyncTournament", null);
    await hub.invoke("JoinCourt", court);
    return { hub, seen };
  };
  const { hub: clerk, seen } = await connect(clerkToken, "c1");
  const { hub: other, seen: seen2 } = await connect(token, "c2");
  await assert.rejects(clerk.invoke("SetActiveMode", "c2", "quyen"));

  await clerk.invoke("SwitchCourtMatch", "c1", null, null, m1, an, binh);
  const open2 = () => other.invoke("SwitchCourtMatch", "c2", null, null, m2, an, chi);
  const turn = (event, extra) => ({ eventId: event.id, athleteId: null, teamId: null, courtId: "c2", trangThai: "cho_bat_dau", ...extra });
  await assert.rejects(open2(), /VĐV An đang ở lượt thi trên Sân 1/);
  await assert.rejects(other.invoke("PublishQuyenState", "c2", turn(solo, { athleteId: an })), /Sân 1/);
  await assert.rejects(other.invoke("PublishQuyenState", "c2", turn(group, { teamId: teamA.id })), /Sân 1/);
  await other.invoke("PublishQuyenState", "c2", turn(solo, { athleteId: chi, orderId: soloOrders.find((o) => o.athleteId === chi).id }));
  const resize = (soSan, expected = 200) => api("PUT", "tournament",
    { ten: "Giải thử", soSan, cuaSoDongThuanGiay: 1.5, tieuDeThe: "V" }, expected);
  assert.match(await resize(1, 409), /sân 2/);
  assert.equal((await api("GET", "tournament")).soSan, 2);
  await other.invoke("RestWaitingQuyen", "c2", seen2.quyen);
  await resize(1);
  await assert.rejects(other.invoke("PublishQuyenState", "c2", turn(solo, { athleteId: chi })), /cấu hình giải/);
  await assert.rejects(open2(), /cấu hình giải/);
  await resize(2);
  t.diagnostic("Một VĐV không mở được ở hai sân, tính cả quyền cá nhân và đồng đội");

  const patch = (changes, action = null) => clerk.invoke("PatchMatchState", "c1", m1, seen.match.matchRunId,
    changes, { trangThai: seen.match.trangThai }, action);
  const remind = (delta, side = "do") => clerk.invoke("ChangeReminder", "c1", m1, seen.match.matchRunId, side, delta);
  const adjust = (side, delta) =>
    clerk.invoke("ChangeMatchScore", "c1", m1, seen.match.matchRunId, side, delta, null, null);
  const counts = () => [seen.match.nhacNhoDo, seen.match.soCanhCaoHiepDo, seen.match.soCanhCaoDo, seen.match.diemChinhThucDo];
  const start = async (hiepHienTai) => {
    await patch({ trangThai: "cho_bat_dau", hiepHienTai: 0, nguoiThang: null, nhacNhoDo: 0, soCanhCaoDo: 0, soCanhCaoHiepDo: 0,
      soLanYTeDo: 0, soLanYTeHiepDo: 0 }, "restart");
    await patch({ trangThai: "dang_thi", hiepHienTai });
    seen.log.length = 0;
  };
  await start(1);
  await assert.rejects(remind(-1), /không có nhắc nhở/);
  for (let i = 0; i < 3; i++) await remind(1);
  assert.deepEqual(counts(), [0, 1, 1, -2]);
  await remind(-1);
  assert.deepEqual(counts(), [2, 0, 0, 0], "Bấm nhầm lần 3 phải về đúng như trước");
  await remind(-1);
  assert.deepEqual(counts(), [1, 0, 0, 0]);
  assert.deepEqual(seen.log.map((x) => x.noiDung), [
    "Nhắc nhở Đỏ (1/3)",
    "Nhắc nhở Đỏ (2/3)",
    "Nhắc nhở Đỏ (3/3): cảnh cáo, trừ 2 điểm. Cảnh cáo 1/3 trong hiệp, 1/4 cả trận",
    "Hoàn tác cảnh cáo Đỏ, cộng lại 2 điểm (còn 2/3 nhắc nhở)",
    "Bỏ nhắc nhở Đỏ (còn 1/3)",
  ]);
  assert.match(seen.log[0].matchTimeLabel, /^Hiệp 1 - \d\d:\d\d$/);
  for (let i = 0; i < 8; i++) await remind(1);
  assert.deepEqual([seen.match.trangThai, seen.match.nguoiThang, seen.match.lyDoKetThuc], ["da_ket_thuc", "xanh", "xu_thua_canh_cao"]);
  const left = seen.match.thoiGianConLaiGiay;
  assert.ok(left > 0 && left < seen.match.thoiGianHiepGiay);
  await patch({ trangThai: "tam_dung", nguoiThang: null });
  assert.equal(seen.match.thoiGianConLaiGiay, left);
  await remind(-1);
  assert.deepEqual(counts(), [2, 2, 2, -4], "Xử thua nhầm cũng hoàn tác được");
  t.diagnostic("Hoàn tác được nhắc nhở lần 3 và cả khi đã bị xử thua, mọi bước đều có nhật ký");

  await start(1);
  await patch({ trangThai: "y_te", dangGoiYTe: "do" });
  await patch({ trangThai: "tam_dung", dangGoiYTe: null });
  await patch({ trangThai: "y_te", dangGoiYTe: "do" });
  await patch({ trangThai: "tam_dung", dangGoiYTe: null, soLanYTeDo: 1, soLanYTeHiepDo: 1 });
  await patch({ trangThai: "y_te", dangGoiYTe: "do" });
  await patch({ trangThai: "da_ket_thuc", dangGoiYTe: null, nguoiThang: "xanh", lyDoKetThuc: "bo_cuoc" });
  const medical = ["Gọi y tế cho Đỏ", "Hủy gọi y tế cho Đỏ", "Gọi y tế cho Đỏ",
    "Đỏ trở lại sau y tế (lần 1/3 trong hiệp, 1/5 cả trận)", "Gọi y tế cho Đỏ", "Đỏ xin thua khi y tế can thiệp"];
  assert.deepEqual(seen.log.map((x) => x.noiDung), medical);
  const saved = (await api("GET", `matches/${m1}/xem-lai`)).log.map((x) => x.noiDung);
  for (const text of [...medical, "Bỏ nhắc nhở Đỏ (còn 1/3)"]) assert.ok(saved.includes(text), "Thiếu trong DB: " + text);
  t.diagnostic("Gọi, hủy và kết thúc y tế đều vào nhật ký và cơ sở dữ liệu");

  // Cơ sở dữ liệu không ghi được: vẫn dừng được đồng hồ, tự lưu lại sau.
  const journal = join(dirname(app.dbPath), "pending-presses");
  const pending = () => readdirSync(journal).filter((name) => name.endsWith(".press")).length;
  const savedState = async () => (await api("GET", `matches/${m1}/xem-lai`)).matchState;
  const until = async (check, label) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.fail(label);
  };
  const pauseWhileFailing = async () => {
    app.sql("INSERT INTO TEST_FAIL VALUES (1);");
    const began = performance.now();
    await patch({ trangThai: "tam_dung" });
    const took = performance.now() - began;
    assert.ok(took < 500, `Tạm dừng mất ${took} ms`);
    assert.equal(seen.match.trangThai, "tam_dung");
    assert.equal(seen.match.pressSessionId, undefined);
    assert.equal((await savedState()).trangThai, "dang_thi", "Lỗi ghi giả lập phải có tác dụng");
    return seen.match.thoiGianConLaiGiay;
  };
  await start(1);
  let stoppedAt = await pauseWhileFailing();
  assert.ok(stoppedAt > 0 && stoppedAt < seen.match.thoiGianHiepGiay);
  assert.equal(pending(), 1);
  await assert.rejects(patch({ trangThai: "dang_thi" }), /đang chờ lưu/);
  assert.equal(seen.match.trangThai, "tam_dung");
  app.sql("DELETE FROM TEST_FAIL;");
  await until(async () => (await savedState()).trangThai === "tam_dung", "Chưa tự lưu lại lệnh tạm dừng");
  assert.equal((await savedState()).thoiGianConLaiGiay, stoppedAt);
  await until(() => pending() === 0, "Tệp chờ phải được dọn");
  await patch({ trangThai: "dang_thi" });
  assert.ok(seen.match.thoiGianConLaiGiay === stoppedAt && seen.match.pressSessionId);
  t.diagnostic("Tạm dừng có hiệu lực ngay khi DB lỗi, tự lưu lại rồi mới cho tiếp tục");

  // Nhật ký trên đĩa cũng không ghi được, như khi ổ cứng đầy.
  await start(1);
  const blockJournal = (blocked) => process.platform === "win32"
    ? execFileSync("icacls", [journal, ...(blocked ? ["/deny", "*S-1-1-0:(WD)"] : ["/remove:d", "*S-1-1-0"])], { stdio: "ignore" })
    : chmodSync(journal, blocked ? 0o555 : 0o755);
  blockJournal(true);
  try {
    assert.throws(() => writeFileSync(join(journal, "thu.tmp"), ""), "Phải chặn được việc tạo tệp chờ");
    stoppedAt = await pauseWhileFailing();
    assert.equal(pending(), 0);
  } finally {
    blockJournal(false);
    app.sql("DELETE FROM TEST_FAIL;");
  }
  await until(async () => (await savedState()).trangThai === "tam_dung", "Chưa lưu lệnh giữ trong bộ nhớ");
  assert.equal((await savedState()).thoiGianConLaiGiay, stoppedAt);
  await until(async () => patch({ trangThai: "dang_thi" }).then(() => true, () => false), "Không tiếp tục được");
  t.diagnostic("Không ghi được cả tệp chờ thì vẫn tạm dừng được");

  await start(2);
  await adjust("do", 1);
  assert.equal(seen.match.trangThai, "dang_thi", "Hiệp chính thì cộng điểm không kết thúc trận");
  await start(3);
  await adjust("xanh", -1);
  assert.equal(seen.match.trangThai, "dang_thi");
  await adjust("xanh", 2);
  assert.deepEqual([seen.match.trangThai, seen.match.nguoiThang, seen.match.lyDoKetThuc], ["da_ket_thuc", "xanh", "diem_vang"]);
  assert.ok(seen.match.thoiGianConLaiGiay < seen.match.thoiGianHiepGiay);
  t.diagnostic("Thư ký cộng điểm trong hiệp phụ thì máy chủ tự xử thắng điểm vàng");

  const result = { nguoiThangId: binh, lyDoKetThuc: "diem_vang", courtId: "c1",
    matchRunId: seen.match.matchRunId, expectedUpdatedAt: seen.match.capNhatLuc };
  for (const change of [{ matchRunId: "cu" }, { expectedUpdatedAt: result.expectedUpdatedAt - 1 },
    { nguoiThangId: an }, { lyDoKetThuc: "thang_diem" }])
    await api("PUT", `matches/${m1}/finish`, { ...result, ...change }, 409);
  await api("PUT", `matches/${m1}/finish`, result);
  await open2();
  assert.equal(seen2.match.matchId, m2);
  assert.match(await resize(1, 409), /sân 2/);
  await assert.rejects(clerk.invoke("PublishQuyenState", "c1", turn(solo, { athleteId: an, courtId: "c1" })), /Sân 2/);
  t.diagnostic("Trận trước xong thì VĐV mở được ở sân khác");
});

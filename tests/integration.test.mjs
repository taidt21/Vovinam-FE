import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { copyFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import * as XLSX from "xlsx";
import { startTestApp } from "./backend.mjs";

test("Giải thử nhiều sân với Firebird, HTTP và SignalR", async (t) => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const until = async (done, label) => {
    for (let i = 0; i < 300 && !done(); i++) await sleep(50);
    assert.ok(done(), "Quá 15 giây chưa xong: " + label);
  };
  const app = await startTestApp();
  const hubs = [];
  t.after(async () => {
    try {
      await Promise.all(hubs.map((c) => c.stop()));
    } finally {
      await app.close();
    }
  });
  // Lỗi ghi giả lập: "all" chặn mọi dòng nhật ký, "score" chỉ chặn dòng ghi điểm.
  // Tạo trigger khi máy chủ đã dừng để mọi kết nối sau đó đều thấy.
  await app.restart(() => app.sql(`
    CREATE TABLE TEST_FAIL (KIND VARCHAR(10));
    CREATE EXCEPTION TEST_FAILURE 'test write failure';
    COMMIT;
    SET TERM ^ ;
    CREATE TRIGGER FAIL_LOG FOR "MatchLogEntries" BEFORE INSERT AS
    BEGIN
      IF (EXISTS(SELECT 1 FROM TEST_FAIL WHERE KIND = 'all'
          OR (KIND = 'score' AND NEW."NoiDung" LIKE '%GHI ĐIỂM%'))) THEN EXCEPTION TEST_FAILURE;
    END^
    SET TERM ; ^`));
  const failWrites = (kind) =>
    app.sql("DELETE FROM TEST_FAIL;" + (kind ? `INSERT INTO TEST_FAIL VALUES ('${kind}');` : ""));
  let token;
  const api = async (method, path, data, expected, auth = token, device) => {
    const headers = auth ? { Authorization: "Bearer " + auth } : {};
    if (device) headers["X-Judge-Device"] = device;
    const form = data instanceof FormData;
    if (!form && data !== undefined) headers["Content-Type"] = "application/json";
    const r = await fetch(app.origin + "/api/" + path, {
      method,
      headers,
      body: form ? data : JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    });
    const text = await r.text();
    if (expected === undefined ? !r.ok : r.status !== expected)
      assert.fail([method, path, r.status, text.slice(0, 400)].join(" "));
    return text && r.headers.get("content-type")?.includes("json")
      ? JSON.parse(text)
      : text;
  };
  const get = (path) => api("GET", path);
  const login = (username, password) =>
    api("POST", "admin-auth/login", { username, password }, 200, null);
  const { username, password } = app;
  token = (await login(username, password)).token;
  assert.ok(token);
  const tournament = {
    ten: "Giải thử",
    soSan: 2,
    cuaSoDongThuanGiay: 5,
    tieuDeThe: "Vovinam",
  };
  await api("PUT", "tournament", tournament, 401, null);
  await api("PUT", "tournament", tournament);
  assert.equal((await get("tournament")).soSan, 2);
  const clerk = {
    username: "thuky",
    password: randomUUID(),
    tenHienThi: "Thư ký thử",
    courtId: "c1",
  };
  await api("POST", "ban-thu-ky-accounts", clerk);
  const secretary = await login(clerk.username, clerk.password);
  assert.equal(secretary.role, "BanThuKy");
  await api("PUT", "tournament", tournament, 403, secretary.token);
  await api("GET", "ban-thu-ky-accounts", undefined, 403, secretary.token);
  t.diagnostic("Đăng nhập, phân quyền và cấu hình hai sân");

  const makeEvent = (ten, loai, extra = {}) =>
    api("POST", "events", {
      ten,
      loai,
      gioiTinh: "nam",
      nhomTuoi: 1,
      hinhThucThi: "ca_nhan",
      ...extra,
    });
  const dk = await makeEvent("", "doi_khang", { hangCan: 45 });
  const q = await makeEvent("Long hổ quyền", "quyen");
  const teamEvent = await makeEvent("Võ nhạc", "quyen", {
    hinhThucThi: "doi",
    nhomTuoi: 0,
  });
  const wb = XLSX.utils.book_new();
  function sheet(name, rows) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  sheet("Đơn vị", [["Tên đơn vị"], ["Khối A"], ["Khối B"]]);
  sheet("Trưởng đoàn - HLV", [
    ["Đơn vị", "Họ tên", "Vai trò"],
    ["Khối A", "Nguyễn Hồng", "HLV"],
    ["Khối B", "Trần Mai", "Trưởng đoàn"],
  ]);
  sheet("VĐV", [
    ["Đơn vị", "Họ tên", "Năm sinh", "Giới tính", "Nhóm tuổi", "Nội dung"],
    ...["An", "Bình", "Chi", "Dũng"].map((n, i) => [
      i % 2 ? "Khối B" : "Khối A",
      "Nguyễn " + n,
      2006,
      "Nam",
      1,
      [dk.tenNgan, q.tenDayDu, teamEvent.tenNgan].join(";"),
    ]),
  ]);
  const form = new FormData();
  form.append(
    "file",
    new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })]),
    "registration.xlsx",
  );
  const imported = await api("POST", "import/registration", form);
  assert.deepEqual(
    [imported.donViMoi, imported.canBo, imported.vdv, imported.dangKyNoiDung],
    [2, 2, 4, 12],
    JSON.stringify(imported),
  );
  assert.equal((await api("POST", "import/registration", form)).vdv, 0);
  const athletes = (await get("dashboard/athletes")).sort((a, b) =>
    a.hoTen.localeCompare(b.hoTen, "vi"),
  );
  const [a, b, c, d] = athletes.map((x) => x.id);
  const teams = await get("dashboard/teams");
  assert.deepEqual(
    teams.map((team) => team.soVdv),
    [2, 2],
  );
  await api("DELETE", "dashboard/teams/" + teams[0].id, undefined, 409);
  const judges = [];
  for (let i = 1; i <= 5; i++) {
    const judge = await api("POST", "trong-tai", {
      hoTen: "Giám định " + i,
      thuTuGiamDinh: i,
      courtId: "c1",
    });
    judges.push(judge.id);
  }
  const judgePath = "trong-tai/" + judges[0];
  const claim = (i, expected = 200) =>
    api("POST", "trong-tai/" + judges[i] + "/chon", {}, expected, null);
  const devices = [];
  for (let i = 0; i < 5; i++) devices.push((await claim(i)).maThietBi);
  await claim(0, 409);
  await api("POST", judgePath + "/bo-chon", {}, 403, null);
  await api("POST", judgePath + "/bo-chon", {}, 403, null, devices[1]);
  await api("POST", judgePath + "/bo-chon", {}, 204, null, devices[0]);
  devices[0] = (await claim(0)).maThietBi;

  // Thư ký sân 2 không được đụng tới cấu hình và trọng tài của sân 1.
  const clerk2 = { ...clerk, username: "thuky2", courtId: "c2" };
  const account2 = await api("POST", "ban-thu-ky-accounts", clerk2);
  const secretary2 = await login(clerk2.username, clerk2.password);
  const asCourt2 = (method, path, data, expected = 403) =>
    api(method, path, data, expected, secretary2.token);
  const settings = { courtId: "c1", tongSoHiep: 2, thoiGianHiepGiay: 60, thoiGianNghiGiay: 30 };
  await asCourt2("PUT", "court-settings/c1", settings);
  await asCourt2("PUT", "court-settings/c2", { ...settings, courtId: "c2" }, 204);
  for (const bad of [
    { tongSoHiep: 0 }, { tongSoHiep: 6 }, { thoiGianHiepGiay: 0 }, { thoiGianHiepGiay: -60 },
    { thoiGianHiepGiay: 601 }, { thoiGianNghiGiay: -1 },
  ])
    await asCourt2("PUT", "court-settings/c2", { ...settings, ...bad }, 400);
  assert.equal((await get("court-settings/c2")).thoiGianHiepGiay, 60);
  await asCourt2("POST", judgePath + "/bo-chon", {});
  await asCourt2("DELETE", judgePath);
  await asCourt2("PUT", judgePath, { hoTen: "X", courtId: "c2", thuTuGiamDinh: null });
  t.diagnostic("Mỗi tên giám định chỉ một thiết bị giữ, chặn thư ký sửa cấu hình và trọng tài của sân khác");
  t.diagnostic("Nhập Excel 3 sheet, bỏ qua dòng trùng và giữ đúng vị trí giám định");

  const final = randomUUID(),
    first = randomUUID(),
    second = randomUUID();
  const semi = (id, red, blue, slot) => ({
    id,
    athleteRedId: red,
    athleteBlueId: blue,
    nextMatchId: final,
    nextMatchSlot: slot,
    vong: "Bán kết",
  });
  const draw = [
    semi(first, a, b, "do"),
    semi(second, c, d, "xanh"),
    { id: final, vong: "Chung kết" },
  ];
  const byEvent = "matches/by-event/" + dk.id;
  await api("PUT", byEvent, [{ id: randomUUID(), athleteRedId: a, athleteBlueId: b, vong: "Chung kết" }], 409);
  await api("PUT", byEvent, [draw[0], { ...draw[1], athleteBlueId: a }, draw[2]], 409);
  assert.deepEqual(await get("matches"), []);
  await api("PUT", byEvent, draw);
  for (const invalid of [
    [draw[0], draw[0]],
    [draw[0]],
    [draw[0], { ...draw[1], nextMatchSlot: "do" }, draw[2]],
    [{ ...draw[0], nextMatchSlot: null }, draw[2]],
    [{ ...draw[0], nextMatchId: first }],
  ])
    await api("PUT", byEvent, invalid, 400);
  assert.equal((await get("matches")).length, 3);

  // Tên trùng khác chữ hoa có dấu, loại sai, và khóa nội dung sau bốc thăm.
  await api("POST", "dashboard/teams", { ten: "KHỐI  A" }, 409);
  const accent = await api("POST", "dashboard/teams", { ten: "Đoàn Đà Nẵng" });
  await api("POST", "dashboard/teams", { ten: "ĐOÀN ĐÀ NẴNG" }, 409);
  await api("PUT", "dashboard/teams/" + accent.id, { ten: "đoàn đà nẵng" }, 204);
  await api("DELETE", "dashboard/teams/" + accent.id, undefined, 204);
  const eventBody = { loai: "doi_khang", gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", hangCan: 45 };
  const soloBody = { ...eventBody, ten: q.ten, loai: "quyen", hangCan: null };
  await api("POST", "events", eventBody, 409);
  await api("POST", "events", { ...soloBody, ten: "ĐƠN LUYỆN LONG HỔ QUYỀN NAM" }, 409);
  await api("POST", "events", { ...eventBody, loai: "sai" }, 400);
  await api("PUT", "events/" + q.id, { ...eventBody, loai: "sai" }, 400);
  await api("PUT", "events/" + dk.id, { ...soloBody, ten: "Khác" }, 409);
  await api("PUT", "events/" + q.id, soloBody, 204);
  assert.match(await api("DELETE", "dashboard/athletes/" + a, undefined, 409), /đã bốc thăm: Đối kháng/);
  const { id: _id, ...profile } = athletes[0];
  await api("PUT", "dashboard/athletes/" + a, { ...profile, eventIds: [q.id, teamEvent.id] }, 409);
  await api("PUT", "dashboard/athletes/" + a, profile, 204);
  await api("POST", "dashboard/athletes", { ...profile, hoTen: "Người mới", eventIds: [dk.id] }, 409);
  const spareAthlete = await api("POST", "dashboard/athletes", { ...profile, hoTen: "Người mới", eventIds: [q.id] });
  await api("DELETE", "dashboard/athletes/" + spareAthlete.id, undefined, 204);
  const flags = async (id) => {
    const event = (await get("events")).find((e) => e.id === id);
    return [event.daBocTham, event.daThi];
  };
  assert.deepEqual([await flags(dk.id), await flags(q.id)], [[true, false], [false, false]]);
  // Chưa thi thì reset để sửa rồi bốc thăm lại được. Kết quả gửi kèm bị bỏ qua.
  await api("PUT", byEvent, []);
  await api("PUT", "events/" + dk.id, eventBody, 204);
  await api("PUT", byEvent, draw.map((m) => ({ ...m, trangThai: "da_hoan_thanh", nguoiThangId: a })));
  assert.ok((await get("matches")).every((m) => m.trangThai === "cho_thi" && m.nguoiThangId === null));
  await api("PUT", "matches/by-event/" + q.id, draw, 400);
  t.diagnostic("Chặn tên trùng có dấu, khóa nội dung và đăng ký sau bốc thăm, reset khi chưa thi");

  async function connect(jwt, courtId = "c1") {
    const hub = new HubConnectionBuilder()
      .withUrl(app.origin + "/hubs/match", jwt ? { accessTokenFactory: () => jwt } : {})
      .configureLogging(LogLevel.None)
      .build();
    hubs.push(hub);
    const state = {};
    hub.on("CourtSnapshot", (court, s) => Object.assign(state, s));
    hub.on("MatchStateUpdated", (court, s) => {
      state.matchState = s;
    });
    hub.on("QuyenStateUpdated", (court, s) => {
      state.quyenState = s;
    });
    hub.on("RoundTimeUp", (court, match) => {
      (state.bells ??= []).push(match);
    });
    await hub.start();
    await hub.invoke("SyncTournament", null);
    await hub.invoke("JoinCourt", courtId);
    return { hub, state };
  }
  let { hub, state } = await connect(secretary.token);
  let observer = await connect();
  await hub.invoke("SwitchCourtMatch", "c1", null, null, first, a, b);
  assert.equal(state.matchState.matchId, first);
  const other = await connect(token, "c2");
  await assert.rejects(observer.hub.invoke("ClearMatchState", "c1", true));
  await assert.rejects(observer.hub.invoke("SetActiveMode", "c2", "quyen"));
  await assert.rejects(hub.invoke("SetActiveMode", "c2", "quyen"));
  await other.hub.invoke("SetActiveMode", "c2", "doi_khang");
  await assert.rejects(hub.invoke("SwitchCourtMatch", "c2", null, null, second, c, d));
  await other.hub.invoke("SwitchCourtMatch", "c2", null, null, second, c, d);
  const viewers = await Promise.all(
    Array.from({ length: 12 }, (_, i) => connect(null, i % 2 ? "c1" : "c2")),
  );
  viewers.forEach(({ state }, i) =>
    assert.equal(state.matchState.matchId, i % 2 ? first : second),
  );
  await api("PUT", byEvent, [], 409);
  await hub.invoke(
    "PatchMatchState",
    "c1",
    first,
    state.matchState.matchRunId,
    { trangThai: "dang_thi", hiepHienTai: 1, capNhatDongHoLuc: Date.now() },
    { trangThai: "cho_bat_dau" },
    null,
  );
  const session = state.matchState.pressSessionId;
  assert.ok(session);
  const press = (i, score, id = session) =>
    observer.hub.invoke(
      "PressLightForRound",
      "c1",
      first,
      1,
      id,
      judges[i],
      "do",
      score,
      null,
      devices[i],
    );
  const screens = [hub, viewers[1].hub];
  const seen = [[], []];
  const scores = [[], []];
  const otherCourt = [];
  const sequence = [0, 0, 1, 2];
  screens.forEach((screen, i) => {
    screen.on("LightPressed", (court, judge, name, color, value) => {
      seen[i].push([court, judge, color, value]);
    });
    screen.on("ConsensusScored", (court, color, value) => {
      scores[i].push([court, color, value]);
    });
  });
  other.hub.on("LightPressed", (court) => otherCourt.push(court));
  other.hub.on("ConsensusScored", (court) => otherCourt.push(court));
  assert.ok(await press(0, 1, "previous"));
  assert.ok(await observer.hub.invoke(
    "PressLightForRound", "c1", first, 1, session, randomUUID(), "do", 2, null, devices[0],
  ));
  // Biết id giám định nhưng không giữ đúng thiết bị thì không bấm thay được.
  for (const device of [null, "", "sai", devices[1]])
    assert.match(
      await observer.hub.invoke(
        "PressLightForRound", "c1", first, 1, session, judges[0], "do", 2, null, device,
      ),
      /^Thiết bị này/,
    );
  const syncScreens = () => Promise.all(screens.map((s) => s.invoke("JoinCourt", "c1")));
  const checkScreens = async () => {
    await syncScreens();
    for (const list of seen)
      assert.deepEqual(list, sequence.map((i) => ["c1", judges[i], "do", 2]));
    for (const list of scores) assert.deepEqual(list, [["c1", "do", 2]]);
    assert.equal(state.matchState.diemChinhThucDo, 2);
    assert.equal(viewers[1].state.matchState.diemChinhThucDo, 2);
    assert.deepEqual(otherCourt, []);
  };
  const sendRed = async () => {
    assert.deepEqual(await Promise.all([press(0, 2), press(0, 2), press(1, 2)]),
      [null, null, null]);
    await syncScreens();
    assert.equal(state.matchState.diemChinhThucDo, 0);
    assert.equal(await press(2, 2), null);
    await checkScreens();
  };
  // Mọi lần ghi nhật ký đều lỗi từ phiếu thứ nhất. Cả điểm và đèn vẫn phải tới
  // hai màn hình, kể cả khi cùng một máy bấm tiếp.
  failWrites("all");
  let timeout;
  try {
    await Promise.race([
      sendRed(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(Error("Điểm vẫn chờ ghi cơ sở dữ liệu")), 3000);
      }),
    ]);
    const saved = await get("matches/" + first + "/xem-lai");
    assert.equal(saved.matchState.diemChinhThucDo, 0);
    assert.equal(saved.log.filter((r) => r.noiDung.includes("bấm Đỏ")).length, 0);
  } finally {
    clearTimeout(timeout);
    // Sau đó chỉ còn giao dịch ghi điểm bị lỗi.
    failWrites("score");
  }
  t.diagnostic("Hai màn hình đã nhận +2 khi cơ sở dữ liệu chưa ghi được");
  // Còn điểm chưa đồng bộ thì không được chốt trận hoặc đặt lại giải.
  await api("PUT", "matches/" + first + "/finish",
    { nguoiThangId: a, lyDoKetThuc: "thang_diem", courtId: "c1" }, 409);
  await api("DELETE", "admin/reset-all", undefined, 409);
  const unsaved = await get("matches/" + first + "/xem-lai");
  assert.equal(unsaved.matchState.diemChinhThucDo, 0);
  await checkScreens();
  const before = state.matchState;
  await observer.hub.stop();
  observer = await connect();
  assert.deepEqual(observer.state.matchState, before);
  assert.equal(other.state.matchState.diemChinhThucDo, 0);
  // Sân 2 đang gọi y tế lúc máy chủ dừng.
  const patchSecond = (target, changes, scoreAction = null) =>
    target.hub.invoke("PatchMatchState", "c2", second, target.state.matchState.matchRunId,
      changes, { trangThai: target.state.matchState.trangThai }, scoreAction);
  await patchSecond(other, { trangThai: "dang_thi", hiepHienTai: 1 });
  await patchSecond(other, { trangThai: "y_te", dangGoiYTe: "do" });
  const medicalLeft = other.state.matchState.thoiGianConLaiGiay;
  const savedLog = observer.state.log;
  assert.ok(savedLog.length >= 5);
  const stoppedAt = Date.now();
  await app.restart(async () => {
    await sleep(4000); // Quãng máy chủ ngừng không được trừ vào giờ thi đấu.
    // Mô phỏng cả trường hợp tệp vẫn còn sau khi giao dịch đầu tiên đã commit.
    const journal = join(dirname(app.dbPath), "pending-presses");
    const files = readdirSync(journal).filter((f) => f.endsWith(".press")).sort();
    assert.ok(files.length > 0);
    copyFileSync(join(journal, files.at(-1)), join(journal, "duplicate.press"));
    failWrites(null);
    // Đã dùng thêm 57 giây y tế trước khi dừng, không phải chờ thật.
    const medical = `FROM "MatchLiveSnapshots" WHERE "StateJson" LIKE '%:_y_te_,%'`;
    const row = app.sql(`SET LIST ON; SELECT CAST("StateJson" AS VARCHAR(8000)) AS J ${medical};`);
    const saved = JSON.parse(row.match(/^J\s+(\{.*\})\s*$/m)[1]);
    saved.yTeBatDauLuc -= 57000;
    saved.thoiGianHiepGiay = 2; // Ngắn hơn mức cho phép để không phải chờ hết hiệp thật.
    app.sql(`UPDATE "MatchLiveSnapshots" SET "StateJson" = '${JSON.stringify(saved).replaceAll("'", "''")}'
      WHERE "StateJson" LIKE '%:_y_te_,%';`);
  });
  const red = await get("matches/" + first + "/xem-lai");
  assert.equal(red.matchState.diemChinhThucDo, 2);
  assert.equal(red.log.filter((r) => r.noiDung.includes("bấm Đỏ")).length, 4);
  assert.equal(red.log.filter((r) => r.noiDung.includes("GHI ĐIỂM: Đỏ")).length, 1);
  t.diagnostic("Khôi phục điểm chưa lưu sau khi dừng đột ngột, không nhân đôi nhật ký");
  ({ hub, state } = await connect(secretary.token));
  observer = await connect();
  assert.deepEqual(
    observer.state.log,
    savedLog,
    "Khôi phục nhật ký sân sau khi khởi động lại",
  );

  // Trận tự tạm dừng, giữ điểm. Chỉ trừ thời gian đã chạy trước khi máy chủ dừng.
  const paused = state.matchState;
  const { pressSessionId: _session, ...rest } = before;
  assert.deepEqual(paused, {
    ...rest,
    trangThai: "tam_dung",
    dungDoMayChu: true,
    thoiGianConLaiGiay: paused.thoiGianConLaiGiay,
    capNhatDongHoLuc: paused.capNhatDongHoLuc,
    capNhatLuc: paused.capNhatLuc,
  });
  const ranFor = (stoppedAt - before.capNhatDongHoLuc) / 1000;
  const counted = before.thoiGianConLaiGiay - paused.thoiGianConLaiGiay;
  assert.ok(counted > ranFor - 2.5 && counted <= ranFor + 0.1, `Đã chạy ${ranFor}s, trừ ${counted}s`);
  assert.ok(await press(0, 2, session));
  const recovered = await connect(token, "c2");
  assert.equal(recovered.state.matchState.matchId, second);
  assert.equal(recovered.state.matchState.diemChinhThucDo, 0);
  await until(() => recovered.state.matchState.trangThai === "da_ket_thuc", "Hết giờ y tế");
  assert.equal(recovered.state.matchState.nguoiThang, "xanh");
  assert.equal(recovered.state.matchState.lyDoKetThuc, "khong_tro_lai_sau_y_te");
  assert.equal(recovered.state.matchState.dangGoiYTe, null);
  assert.equal(recovered.state.matchState.thoiGianConLaiGiay, medicalLeft);
  assert.equal(recovered.state.bells, undefined);
  t.diagnostic("Khởi động lại thì tạm dừng trận, không trừ quãng ngừng vào giờ thi đấu và giờ y tế");

  // Không có trang thư ký nào chạy đồng hồ: máy chủ tự kết thúc hiệp.
  const now2 = () => recovered.state.matchState;
  const reset2 = () => patchSecond(recovered, { trangThai: "cho_bat_dau", hiepHienTai: 0, nguoiThang: null }, "restart");
  await reset2();
  for (const bad of [{ thoiGianHiepGiay: 0 }, { thoiGianNghiGiay: -5 }, { tongSoHiep: 1.5 }])
    await assert.rejects(patchSecond(recovered, bad), /phải là số nguyên/);
  const round2 = 2;
  await patchSecond(recovered, { tongSoHiep: 2, thoiGianNghiGiay: 45 });
  assert.equal(now2().thoiGianConLaiGiay, round2);
  await patchSecond(recovered, { trangThai: "dang_thi", hiepHienTai: 1, thoiGianConLaiGiay: 900 });
  await sleep(500);
  await patchSecond(recovered, { trangThai: "tam_dung", thoiGianConLaiGiay: 900 });
  const left2 = now2().thoiGianConLaiGiay;
  assert.ok(left2 > round2 - 1.5 && left2 <= round2 - 0.4, "Máy chủ tự tính thời gian còn lại: " + left2);
  await patchSecond(recovered, { trangThai: "dang_thi", capNhatDongHoLuc: Date.now() + 60000 });
  await until(() => now2().trangThai === "nghi_giua_hiep", "Hết hiệp 1");
  assert.equal(now2().thoiGianConLaiGiay, now2().thoiGianNghiGiay);
  assert.deepEqual(recovered.state.bells, [second]);
  await patchSecond(recovered, { trangThai: "dang_thi", hiepHienTai: 2 });
  await until(() => now2().trangThai === "tam_dung", "Hòa ở hiệp cuối");
  assert.equal(now2().thoiGianConLaiGiay, 0);
  assert.equal(now2().nguoiThang, null);
  await api("PUT", "tournament", { ...tournament, choPhepHiepPhu: true });
  await reset2();
  await patchSecond(recovered, { trangThai: "dang_thi", hiepHienTai: 2 });
  await until(() => now2().trangThai === "nghi_giua_hiep", "Hòa thì vào hiệp phụ");
  await patchSecond(recovered, { trangThai: "dang_thi", hiepHienTai: 3 });
  await until(() => now2().trangThai === "tam_dung", "Chỉ một hiệp phụ");
  await api("PUT", "tournament", tournament);
  await reset2();
  await patchSecond(recovered, { trangThai: "dang_thi", hiepHienTai: 2 });
  await recovered.hub.invoke("ChangeMatchScore", "c2", second, now2().matchRunId, "xanh", 1, null, null);
  await until(() => now2().trangThai === "da_ket_thuc", "Thắng điểm khi hết giờ");
  assert.equal(now2().nguoiThang, "xanh");
  assert.equal(now2().lyDoKetThuc, "thang_diem");
  assert.equal(recovered.state.bells.length, 5);
  await reset2();
  t.diagnostic("Máy chủ tự hết hiệp, nghỉ, hiệp phụ, xử thắng và giữ đồng hồ khi tạm dừng");
  await hub.invoke("PatchMatchState", "c1", first, state.matchState.matchRunId,
    { trangThai: "dang_thi" }, { trangThai: "tam_dung" }, null);
  assert.ok(state.matchState.pressSessionId && state.matchState.pressSessionId !== session);
  assert.equal(state.matchState.dungDoMayChu, undefined);
  assert.equal(state.matchState.thoiGianConLaiGiay, paused.thoiGianConLaiGiay);
  await recovered.hub.invoke(
    "SwitchCourtMatch",
    "c2",
    second,
    recovered.state.matchState.matchRunId,
    null,
    null,
    null,
  );
  t.diagnostic("Hai sân, 12 máy xem đồng thời, nối lại và khởi động lại máy chủ giữa hiệp");
  const panels = await Promise.all(Array.from({ length: 5 }, () => connect()));
  const signals = [];
  const lights = [];
  hub.on("ConsensusScored", (court, color, points) => signals.push([court, color, points]));
  hub.on("LightPressed", (court, judge, name, color) => lights.push([court, judge, color]));
  const vote = async (i, points = 1, color = "xanh") => {
    const error = await panels[i].hub.invoke(
      "PressLightForRound",
      "c1",
      first,
      1,
      state.matchState.pressSessionId,
      judges[i],
      color,
      points,
      null,
      devices[i],
    );
    assert.equal(error, null);
  };
  const checkBlue = async (expected, label) => {
    await hub.invoke("JoinCourt", "c1");
    assert.equal(state.matchState.diemChinhThucDo, 2, "Điểm đỏ phải giữ nguyên");
    assert.equal(state.matchState.diemChinhThucXanh, expected, label);
  };

  // Chốt ngay ở 3/5. Hai phiếu +2 đến sau vẫn sáng đèn, không làm đổi điểm.
  failWrites("all");
  try {
    await Promise.all([vote(0), vote(1), vote(2)]);
    await checkBlue(1, "Đã hiển thị điểm dù cơ sở dữ liệu chưa lưu được");
    for (let i = 0; i < 40 && !state.pressStorageDelayed; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      await hub.invoke("JoinCourt", "c1");
    }
    assert.equal(state.pressStorageDelayed, true);
    const saved = await get("matches/" + first + "/xem-lai");
    assert.equal(saved.matchState.diemChinhThucXanh, 0);
  } finally {
    failWrites(null);
  }
  await checkBlue(1, "Ba giám định cùng bấm +1");
  await vote(3, 2);
  await vote(4, 2);
  await vote(0);
  await checkBlue(1, "GĐ4 và GĐ5 không được ghép với lần bấm tiếp theo của GĐ1");
  assert.deepEqual(signals, [["c1", "xanh", 1]]);
  assert.equal(lights.length, 6);
  assert.equal(new Set(lights.map((event) => event[1])).size, 5);

  // Đòn thứ hai trong cùng khoảng thời gian vẫn đủ ba người riêng biệt.
  await vote(3);
  await checkBlue(1, "Đòn mới chỉ có hai phiếu");
  await vote(4);
  await checkBlue(2, "Đòn mới có đủ ba phiếu");
  assert.deepEqual(signals, [
    ["c1", "xanh", 1],
    ["c1", "xanh", 1],
  ]);
  t.diagnostic("5/5 và một lượt bấm thêm chỉ ghi một lần, ba phiếu mới ghi đòn tiếp theo");
  // Đòn vừa chốt có GĐ1, 4, 5. GĐ2 bổ sung thành 4/5 khi GĐ1 đã bấm lại.
  await vote(0);
  await vote(1, 2);
  await vote(3);
  await checkBlue(2, "Phiếu thứ tư không được ghép với hai phiếu mới");
  await vote(4);
  await checkBlue(3, "Ba giám định bấm lại vẫn chốt được đòn kế tiếp");
  assert.equal(signals.length, 3);
  assert.equal(lights.length, 12);

  // GĐ2 và GĐ3 chưa bấm ở đòn vừa chốt. Qua cửa sổ cũ, họ được tính ngay.
  await new Promise((resolve) =>
    setTimeout(resolve, tournament.cuaSoDongThuanGiay * 1000 + 100),
  );
  await hub.invoke("JoinCourt", "c1");
  assert.equal(state.pressStorageDelayed, false);
  const resaved = await get("matches/" + first + "/xem-lai");
  assert.equal(resaved.matchState.diemChinhThucXanh, 3);
  t.diagnostic("Tự lưu lại sau khi hết lỗi ghi, không phát lại điểm");
  await Promise.all([vote(1, 2), vote(2, 2), vote(0)]);
  await checkBlue(5, "Hết cửa sổ cũ, ba phiếu mới đủ chốt +2");
  assert.deepEqual(signals.at(-1), ["c1", "xanh", 2]);
  assert.equal(signals.length, 4);
  assert.equal(lights.length, 15);
  const beforeFinish = await get("matches");
  await api(
    "PUT",
    "matches/" + first + "/finish",
    { nguoiThangId: a, lyDoKetThuc: "", courtId: "c1" },
    400,
  );
  await api(
    "PUT",
    "matches/" + first + "/finish",
    { nguoiThangId: c, lyDoKetThuc: "thang_diem", courtId: "c1" },
    409,
  );
  await api(
    "PUT",
    "matches/" + first + "/finish",
    { nguoiThangId: a, lyDoKetThuc: "thang_diem", courtId: "c2" },
    409,
  );
  assert.deepEqual(await get("matches"), beforeFinish);
  t.diagnostic(
    "Bảo toàn nhánh cũ khi bốc thăm lỗi, đồng bộ điểm, loại phiếu trùng và phiếu cũ",
  );

  const finish = (id, nguoiThangId, courtId = null, code = 200) =>
    api(
      "PUT",
      "matches/" + id + "/finish",
      { nguoiThangId, lyDoKetThuc: "thang_diem", courtId, ...(courtId && {
        matchRunId: state.matchState.matchRunId, expectedUpdatedAt: state.matchState.capNhatLuc,
      }) },
      code,
    );
  await asCourt2("PUT", "matches/" + first + "/finish", {
    nguoiThangId: a,
    lyDoKetThuc: "thang_diem",
    courtId: "c1",
  });
  const endFirst = () => hub.invoke("PatchMatchState", "c1", first, state.matchState.matchRunId,
    { trangThai: "da_ket_thuc", nguoiThang: "do", lyDoKetThuc: "thang_diem" }, { trangThai: state.matchState.trangThai }, null);
  await finish(first, a, "c1", 409);
  await endFirst();
  await finish(first, a, "c1");
  await finish(first, a, "c1");
  const revision = {
    action: "edit",
    expectedWinnerId: a,
    expectedReason: "thang_diem",
    winnerId: b,
    reason: "thang_diem",
  };
  await asCourt2("PUT", "matches/" + first + "/result-revision", revision);
  await finish(first, b, "c1", 409);
  const replay = await get("matches/" + first + "/xem-lai");
  assert.equal(replay.matchState.diemChinhThucDo, 2);
  assert.equal(replay.matchState.diemChinhThucXanh, 5);
  assert.equal(
    replay.log.filter((row) => row.noiDung.includes("GHI ĐIỂM: Xanh")).length,
    4,
  );
  assert.equal(replay.log.filter((row) => row.noiDung.includes("bấm Xanh")).length, 15);
  const extra = replay.log.filter((row) => row.noiDung.includes("bổ sung cho đòn đã chốt"));
  assert.equal(extra.filter((row) => row.noiDung.includes("4/5")).length, 2);
  assert.equal(extra.filter((row) => row.noiDung.includes("5/5")).length, 1);
  const edit = (before, after, code) =>
    api(
      "PUT",
      "matches/" + first + "/result-revision",
      {
        action: "edit",
        expectedWinnerId: before,
        expectedReason: "thang_diem",
        winnerId: after,
        reason: "thang_diem",
      },
      code,
    );
  await edit(c, b, 409);
  const redo = { action: "replay", expectedWinnerId: a, expectedReason: "thang_diem" };
  const revisionPath = "matches/" + first + "/result-revision";
  await api("PUT", revisionPath, { ...redo, winnerId: b }, 400);
  await api("PUT", revisionPath, redo, 204);
  await api("PUT", revisionPath, redo, 204);
  assert.equal((await get("matches")).find((m) => m.id === final).athleteRedId, null);
  await hub.invoke("SwitchCourtMatch", "c1", null, null, first, a, b);
  await app.restart();
  ({ hub, state } = await connect(secretary.token));
  observer = await connect();
  assert.equal(state.matchState.matchId, first);
  assert.equal(state.matchState.diemChinhThucDo, 0);
  assert.deepEqual(
    state.log,
    [],
    "Không đưa nhật ký lần đấu cũ lên sân sau khi mở lại trận",
  );
  await endFirst();
  await finish(first, a, "c1");
  await edit(a, b, 204);
  assert.equal((await get("matches")).find((m) => m.id === final).athleteRedId, b);
  await edit(b, a, 204);
  await finish(second, c);
  await finish(final, a);
  await edit(a, b, 409);
  assert.match(await api("PUT", byEvent, draw, 409), /đang hoặc đã thi đấu/);
  await api("PUT", byEvent, [], 409);
  assert.deepEqual(await flags(dk.id), [true, true]);
  assert.equal((await get("matches")).filter((m) => m.nguoiThangId).length, 3);
  const medals = (await get("results/standings")).doiKhang[dk.id];
  assert.equal(medals.vang, a);
  assert.deepEqual(medals.bac, [c]);
  assert.deepEqual(medals.dong.sort(), [b, d].sort());
  t.diagnostic(
    "Chốt, xem lại, sửa kết quả và kiểm tra người vào vòng sau, huy chương đối kháng",
  );

  const orderPath = "performance-orders/by-event/";
  await api("PUT", orderPath + teamEvent.id, [{ teamId: teams[0].id, thuTu: 0 }], 409);
  await api("PUT", orderPath + q.id, [a, b].map((athleteId, thuTu) => ({ athleteId, thuTu })), 409);
  assert.deepEqual(await get("performance-orders"), []);
  // Hai VĐV chỉ thi đối kháng và đồng đội, rút khỏi quyền cá nhân trước khi bốc thăm.
  for (const athlete of athletes.slice(2))
    await api("PUT", "dashboard/athletes/" + athlete.id, { ...athlete, eventIds: [dk.id, teamEvent.id] }, 204);
  t.diagnostic("Không bốc thăm nếu thiếu VĐV, thiếu đội hoặc một VĐV xuất hiện hai lần");
  await api(
    "PUT",
    orderPath + teamEvent.id,
    teams.map((team, thuTu) => ({ teamId: team.id, thuTu })),
  );
  const orders = await api(
    "PUT",
    orderPath + q.id,
    [a, b].map((athleteId, thuTu) => ({ athleteId, thuTu })),
  );
  await api("PUT", orderPath + q.id, [], 409);
  await api("DELETE", "dashboard/athletes/" + a, undefined, 409);
  for (const order of orders) {
    const entry = { eventId: q.id, athleteId: order.athleteId, teamId: null };
    const turn = { ...entry, orderId: order.id, courtId: "c1" };
    const waiting = { ...turn, trangThai: "cho_bat_dau" };
    if (order === orders[0]) {
      await assert.rejects(observer.hub.invoke("PublishQuyenState", "c1", waiting));
      await assert.rejects(
        hub.invoke("PublishQuyenState", "c2", { ...waiting, courtId: "c2" }),
      );
    }
    await hub.invoke("PublishQuyenState", "c1", waiting);
    await api("DELETE", "events/" + q.id, undefined, 409);
    const score = (i, diem, code) =>
      api(
        "PUT",
        "quyen-judge-scores",
        { ...turn, giamKhaoId: judges[i], tenGiamKhao: "Giám định " + (i + 1), diem },
        code,
        null,
        devices[i],
      );
    await score(0, 8, 409);
    if (order === orders[1]) {
      const step = (trangThai, extra = {}) =>
        hub.invoke("PublishQuyenState", "c1", { ...turn, trangThai, ...extra, expected: state.quyenState });
      await step("dang_thi");
      await api("DELETE", "events/" + q.id, undefined, 409);
      await sleep(1500);
      const openedAt = state.quyenState.capNhatDongHoLuc;
      const ran = (Date.now() - openedAt) / 1000;
      await app.restart(() => sleep(3000));
      ({ hub, state } = await connect(secretary.token));
      assert.equal(state.quyenState.trangThai, "tam_dung");
      await api("DELETE", "events/" + q.id, undefined, 409);
      assert.equal(state.quyenState.dungDoMayChu, true);
      const elapsed = state.quyenState.thoiGianDaTroiGiay;
      assert.ok(elapsed <= ran + 0.5, `Đã thi ${ran}s, ghi ${elapsed}s`);
      await step("dang_thi", { thoiGianDaTroiGiay: 500 });
      assert.equal(state.quyenState.dungDoMayChu, undefined);
      await step("tam_dung", { thoiGianDaTroiGiay: 500 });
      assert.ok(state.quyenState.thoiGianDaTroiGiay < elapsed + 2);
      t.diagnostic("Đồng hồ quyền cũng tạm dừng khi khởi động lại và do máy chủ tính");
    }
    await hub.invoke("PublishQuyenState", "c1", {
      ...turn,
      trangThai: "da_ket_thuc",
      expected: state.quyenState,
    });
    await api("DELETE", "events/" + q.id, undefined, 409);
    if (order === orders[0]) {
      const saved = state.quyenState;
      await app.restart();
      ({ hub, state } = await connect(secretary.token));
      assert.deepEqual(state.quyenState, saved);
      assert.equal(state.matchState, null);
      assert.equal(state.activeMode, "quyen");
    }
    const done = {
      ...entry,
      courtId: "c1",
      capNhatLuc: state.quyenState.capNhatLuc,
      lyDo: "hoan_thanh",
    };
    await api("PUT", "quyen-judge-scores/lock", entry, 409);
    for (const [i, value] of [7, 8.11, 8.14, 8.25, 9.9].entries())
      await score(i, value, 200);
    const query = new URLSearchParams({ eventId: q.id, athleteId: entry.athleteId });
    const publicScores = () =>
      api("GET", "quyen-judge-scores/public?" + query, undefined, 200, null);
    await score(0, 7.1, 200);
    const forged = { ...turn, giamKhaoId: judges[0], tenGiamKhao: "Giả", diem: 1 };
    await api("PUT", "quyen-judge-scores", forged, 403, null);
    await api("PUT", "quyen-judge-scores", forged, 403, null, devices[1]);
    await api("PUT", "quyen-judge-scores", { ...forged, giamKhaoId: randomUUID() }, 403, null, devices[0]);
    await api("PUT", "quyen-judge-scores", { ...forged, courtId: "c2" }, 403, null, devices[0]);
    const hidden = await publicScores();
    assert.equal(hidden.locked, false);
    assert.equal(hidden.scores.length, 5);
    if (order === orders[0]) {
      // Thay giám định 5 sau khi người cũ đã chấm: phiếu cũ không được tính, cũng không chặn khóa.
      const seat = (id, thuTuGiamDinh, hoTen) =>
        api("PUT", "trong-tai/" + id, { hoTen, courtId: "c1", thuTuGiamDinh }, 204);
      const spare = await api("POST", "trong-tai", { hoTen: "Dự bị", courtId: "c1", thuTuGiamDinh: null });
      const spareDevice = (await api("POST", "trong-tai/" + spare.id + "/chon", {}, 200, null)).maThietBi;
      const lockedIds = async () =>
        (await publicScores()).scores.map((row) => row.giamKhaoId).sort();
      await seat(judges[4], null, "Giám định 5");
      await seat(spare.id, 5, "Dự bị");
      assert.match(await api("PUT", "quyen-judge-scores/lock", entry, 409), /thiếu Giám định 5/);
      assert.equal((await publicScores()).scores.length, 5, "Khóa bị từ chối thì không mất phiếu nào");
      await api("PUT", "quyen-judge-scores",
        { ...turn, giamKhaoId: spare.id, tenGiamKhao: "Dự bị", diem: 9 }, 200, null, spareDevice);
      await api("PUT", "quyen-judge-scores/lock", entry, 204);
      assert.deepEqual(await lockedIds(), [...judges.slice(0, 4), spare.id].sort());
      await api("DELETE", "quyen-judge-scores/lock?" + query, undefined, 204);
      await seat(spare.id, null, "Dự bị");
      await seat(judges[4], 5, "Giám định 5");
      await score(4, 9.9, 200);
      t.diagnostic("Thay giám định giữa lượt vẫn chỉ tính đúng 5 người đang ngồi sân");
    }
    const mine = await api(
      "GET",
      "quyen-judge-scores/judge?" + query + "&giamKhaoId=" + judges[0],
      undefined,
      200,
      null,
      devices[0],
    );
    await api(
      "GET",
      "quyen-judge-scores/judge?" + query + "&giamKhaoId=" + judges[0],
      undefined,
      403,
      null,
    );
    assert.equal(mine.locked, false);
    assert.equal(mine.score.diem, 7.1);
    assert.ok(hidden.scores.every((row) => row.diem === null));
    await asCourt2("PUT", "quyen-judge-scores/lock", entry);
    await asCourt2("DELETE", "quyen-judge-scores?" + query);
    await asCourt2("POST", "quyen-luot-hoan-thanh", done);
    await asCourt2("POST", "quyen-luot-hoan-thanh/replay", done);
    await asCourt2("POST", "quyen-luot-hoan-thanh/release", done);
    await api("PUT", "quyen-judge-scores/lock", entry, 204, secretary.token);
    await asCourt2("DELETE", "quyen-judge-scores/lock?" + query);
    assert.equal(
      (await publicScores()).scores.find((row) => row.giamKhaoId === judges[0]).diem,
      7.1,
    );
    await api("DELETE", "quyen-judge-scores/lock?" + query, undefined, 401, null);
    await api("DELETE", "quyen-judge-scores/lock?" + query, undefined, 204);
    await score(0, 7, 200);
    await api("POST", "quyen-luot-hoan-thanh", done, 409);
    await api("PUT", "quyen-judge-scores/lock", entry);
    await score(0, 10, 409);
    const published = await api(
      "GET",
      "quyen-judge-scores/locked-results",
      undefined,
      200,
      null,
    );
    assert.equal(
      published.filter((row) => row.eventId === q.id && row.athleteId === entry.athleteId)
        .length,
      5,
    );
    await api("POST", "quyen-luot-hoan-thanh", done);
    await api("POST", "quyen-luot-hoan-thanh/release", done);
  }
  const standings = async () => (await get("results/standings")).quyen[q.id];
  const pending = await standings();
  assert.equal(pending.choPhanHang, true);
  const tie = pending.ties[0];
  assert.equal(tie.diem, 24.5);
  assert.equal(tie.daPhanHang, false);
  const decide = "quyen-results/" + q.id + "/tie-break";
  await api("POST", decide, { signature: tie.signature, orderIds: [orders[0].id] }, 400);
  await api("POST", decide, {
    signature: tie.signature,
    orderIds: [orders[1].id, orders[0].id],
  });
  assert.deepEqual(
    (await standings()).ranking.map((r) => [r.athleteId, r.huyChuong]),
    [
      [b, 1],
      [a, 2],
    ],
  );
  // Chọn nhầm vẫn sửa được. Bảng tổng kết đang chiếu theo hạng cũ thì phải gỡ.
  const decided = (await standings()).ties[0];
  assert.deepEqual(
    [decided.signature, decided.daPhanHang, decided.orderIds],
    [tie.signature, true, [orders[1].id, orders[0].id]],
  );
  await hub.invoke("PublishEventSummary", "c1", { courtId: "c1", eventId: q.id, items: [] });
  assert.equal((await connect(secretary.token)).state.eventSummary.eventId, q.id);
  await api("POST", decide, { signature: tie.signature, orderIds: [orders[0].id, orders[1].id] });
  assert.deepEqual((await standings()).ranking.map((r) => r.athleteId), [a, b]);
  assert.equal((await connect(secretary.token)).state.eventSummary ?? null, null);
  await api("POST", decide, { signature: tie.signature, orderIds: [orders[1].id, orders[0].id] });
  await api("PUT", orderPath + q.id + "?confirmReset=true", [], 409);
  assert.equal((await get("quyen-judge-scores/locked-results")).length, 10);
  // Cơ sở dữ liệu tự chặn dòng trùng, kể cả khi mã chương trình bỏ sót.
  for (const table of ["QuyenJudgeScores", "QuyenScoreLocks", "QuyenLuotHoanThanhs"])
    assert.throws(
      () => app.sql(`SET TERM ^ ;
        EXECUTE BLOCK AS DECLARE COLS VARCHAR(2000);
        BEGIN
          SELECT LIST('"' || TRIM(RDB$FIELD_NAME) || '"') FROM RDB$RELATION_FIELDS
            WHERE RDB$RELATION_NAME = '${table}' AND RDB$FIELD_NAME <> 'Id' INTO COLS;
          EXECUTE STATEMENT 'INSERT INTO "${table}" ("Id",' || COLS || ') SELECT FIRST 1 GEN_UUID(),'
            || COLS || ' FROM "${table}"';
        END^
        SET TERM ; ^`),
      new RegExp("UX_" + table),
      table,
    );
  t.diagnostic("Khóa điểm quyền, xử lý hòa và xác nhận thứ hạng");

  // Đổi tên hiển thị không đăng xuất. Đổi sân hoặc xóa tài khoản thì thu hồi ngay.
  const accountPath = "ban-thu-ky-accounts/" + account2.id;
  await api("PUT", accountPath, { tenHienThi: "Tên mới", courtId: "c2" });
  await asCourt2("GET", "quyen-judge-scores", undefined, 200);
  await api("PUT", accountPath, { tenHienThi: "Tên mới", courtId: "c1" });
  await asCourt2("GET", "quyen-judge-scores", undefined, 401);
  const again = await login(clerk2.username, clerk2.password);
  const revoked = await connect(again.token);
  const closed = new Promise((resolve) => revoked.hub.onclose(resolve));
  await api("DELETE", accountPath);
  await Promise.race([
    closed,
    new Promise((_, reject) => setTimeout(() => reject(Error("Kết nối cũ chưa bị ngắt")), 5000)),
  ]);
  await api("GET", "quyen-judge-scores", undefined, 401, again.token);
  const stale = await connect(again.token);
  await assert.rejects(stale.hub.invoke("SetActiveMode", "c1", "quyen"));
  t.diagnostic("Thu hồi token và kết nối của thư ký khi đổi sân hoặc xóa tài khoản");
  await api("DELETE", "admin/reset-all", undefined, 403, secretary.token);

  // Xuất cả giải kèm ảnh. Chỉ nhập lại được khi phần mềm trống.
  const archive = "admin/du-lieu";
  const customCourt = { courtId: "c2", tongSoHiep: 5, thoiGianHiepGiay: 180, thoiGianNghiGiay: 90 };
  await api("PUT", "court-settings/c2", customCourt, 204);
  assert.deepEqual(await get("court-settings/c2"), customCourt);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const logoForm = new FormData();
  logoForm.append("file", new Blob([png]), "logo.png");
  const logo = await api("POST", "the-vdv-logos", logoForm);
  await api("GET", archive, undefined, 403, secretary.token);
  await api("GET", archive, undefined, 401, null);
  const exported = await get(archive);
  assert.equal(exported.soAnh, Object.keys(exported.anh).length);
  const logoPath = join(dirname(app.dbPath), "wwwroot", logo.duongDan);
  const { rename } = await import("node:fs/promises");
  await rename(logoPath, logoPath + ".tam");
  try {
    assert.match(await api("GET", archive, undefined, 409), /Thiếu ảnh/);
  } finally {
    await rename(logoPath + ".tam", logoPath);
  }
  const publicData = ["matches", "events", "dashboard/athletes", "dashboard/teams", "performance-orders",
    "can-bo-doan", "the-vdv-logos", "quyen-judge-scores", "quyen-judge-scores/locks", "quyen-luot-hoan-thanh",
    "results/standings", "tournament", "court-settings/c2", "matches/" + first + "/xem-lai"];
  const readAll = async () => Object.fromEntries(
    await Promise.all(publicData.map(async (path) => [path, await get(path)])));
  const beforeReset = await readAll();
  assert.ok(exported.duLieu.phieuQuyen.length >= 10 && exported.duLieu.nhatKyTran.length > 0);
  assert.doesNotMatch(JSON.stringify(exported), /passwordHash|maThietBi/i);
  assert.equal((await get(archive + "/trang-thai")).trong, false);
  await api("POST", archive, exported, 409);

  await api("DELETE", "admin/reset-all");
  assert.deepEqual(await get("court-settings/c2"), {
    courtId: "c2", tongSoHiep: 2, thoiGianHiepGiay: 60, thoiGianNghiGiay: 30,
  });
  for (const path of [
    "matches",
    "events",
    "dashboard/athletes",
    "dashboard/teams",
    "trong-tai",
    "performance-orders",
  ])
    assert.deepEqual(await get(path), []);
  await assert.rejects(hub.invoke("JoinCourt", "c1"));
  const clean = await connect();
  assert.equal(clean.state.matchState, null);
  assert.equal(clean.state.quyenState, null);
  assert.equal((await login(clerk.username, clerk.password)).role, "BanThuKy");
  t.diagnostic("Đặt lại giải trả thông số sân về mặc định và vẫn giữ tài khoản thư ký");

  assert.equal((await get(archive + "/trang-thai")).trong, true);
  await api("POST", archive, exported, 403, secretary.token);
  const variant = (change) => {
    const copy = structuredClone(exported);
    change(copy);
    return copy;
  };
  for (const bad of [
    {},
    [],
    variant((f) => (f.phienBan = 99)),
    variant((f) => delete f.duLieu.tran),
    variant((f) => (f.duLieu.vdv[0].teamId = randomUUID())),
    variant((f) => (f.duLieu.vdv[0].id = "sai")),
    variant((f) => (f.duLieu.vdv[0] = null)),
    variant((f) => delete f.anh[Object.keys(f.anh)[0]]),
    variant((f) => { f.duLieu.logo[0].duongDan = "/uploads/logos/thieu.png"; }),
    variant((f) => { delete f.soAnh; f.anh["../../ngoai.png"] = "AAAA"; }),
    variant((f) => { delete f.soAnh; f.anh["logos/a.exe"] = "AAAA"; }),
    variant((f) => (f.anh["logos/a.png"] = "không phải ảnh")),
  ]) {
    await api("POST", archive, bad, 400);
    assert.equal((await get(archive + "/trang-thai")).trong, true, "Nhập lỗi thì vẫn trống");
  }
  const logoFile = () => fetch(app.origin + logo.duongDan);
  await api("POST", archive, exported, 204);
  assert.deepEqual(await readAll(), beforeReset);
  assert.deepEqual(Buffer.from(await (await logoFile()).arrayBuffer()), png);
  const again2 = await get(archive);
  const judgesFree = exported.duLieu.trongTai.map((j) => ({ ...j, daChonThietBi: false }));
  assert.deepEqual(again2.duLieu, { ...exported.duLieu, trongTai: judgesFree });
  assert.deepEqual(again2.anh, exported.anh);
  await api("POST", archive, exported, 409);
  assert.equal((await claim(0)).maThietBi.length, 64);
  t.diagnostic("Xuất và nhập lại cả giải, giữ nguyên điểm, nhật ký, thứ hạng và ảnh");

  // Tệp xuất giữa hiệp: trận tạm dừng tại lúc xuất, không trừ thời gian cho đến lúc nhập.
  await api("DELETE", "admin/reset-all");
  const at = Date.parse(exported.xuatLuc) - 3600_000;
  await api("POST", archive, variant((f) => {
    f.xuatLuc = new Date(at).toISOString();
    const row = f.duLieu.trangThaiTran.find((s) => s.id.toLowerCase() === first);
    const match = f.duLieu.tran.find((m) => m.id.toLowerCase() === first);
    Object.assign(match, { trangThai: "dang_thi", courtId: "c1", nguoiThangId: null });
    row.stateJson = JSON.stringify({ ...JSON.parse(row.stateJson), courtId: "c1", trangThai: "dang_thi", nguoiThang: null,
      diemChinhThucDo: 2, diemChinhThucXanh: 1, thoiGianConLaiGiay: 50, capNhatDongHoLuc: at - 10000, capNhatLuc: at - 10000 });
  }), 204);
  const viewer = await connect(token);
  assert.equal(viewer.state.matchState.trangThai, "tam_dung");
  assert.equal(viewer.state.matchState.thoiGianConLaiGiay, 40);
  assert.equal(viewer.state.matchState.diemChinhThucDo, 2);
  t.diagnostic("Nhập tệp xuất giữa hiệp thì trận tạm dừng đúng thời gian còn lại");
});

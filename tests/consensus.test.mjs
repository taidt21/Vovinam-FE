import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { startTestApp } from "./backend.mjs";

// Trong cửa sổ đồng thuận, mức nào nhiều phiếu hơn thì điểm theo mức đó, kể cả khi đã ghi điểm.
test("Phiếu đến sau đổi mức điểm theo số đông", async (t) => {
  const WINDOW = 1500;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
  const api = async (method, path, data, auth = token) => {
    const response = await fetch(app.origin + "/api/" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: "Bearer " + auth } : {}) },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const text = await response.text();
    assert.ok(response.ok, [method, path, response.status, text.slice(0, 300)].join(" "));
    return text && response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  };
  token = (await api("POST", "admin-auth/login", { username: app.username, password: app.password }, null)).token;
  await api("PUT", "tournament", { ten: "Giải thử", soSan: 1, cuaSoDongThuanGiay: WINDOW / 1000, tieuDeThe: "V" });
  await api("PUT", "court-settings/c1", { courtId: "c1", tongSoHiep: 2, thoiGianHiepGiay: 10, thoiGianNghiGiay: 30 });
  const event = await api("POST", "events",
    { ten: "Đối kháng 45kg", loai: "doi_khang", gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", hangCan: 45 });
  const team = await api("POST", "dashboard/teams", { ten: "Đoàn A" });
  const [red, blue] = await Promise.all(["Đỏ", "Xanh"].map(async (hoTen) => (await api("POST", "dashboard/athletes",
    { hoTen, namSinh: 2006, gioiTinh: "nam", nhomTuoi: 1, teamId: team.id, eventIds: [event.id] })).id));
  const match = randomUUID();
  await api("PUT", "matches/by-event/" + event.id,
    [{ id: match, athleteRedId: red, athleteBlueId: blue, vong: "Chung kết" }]);

  async function connect(jwt) {
    const hub = new HubConnectionBuilder()
      .withUrl(app.origin + "/hubs/match", jwt ? { accessTokenFactory: () => jwt } : {})
      .configureLogging(LogLevel.None).build();
    hubs.push(hub);
    const seen = { state: null, lights: 0, events: [], log: [], bells: 0 };
    hub.on("CourtSnapshot", (_, s) => { seen.state = s.matchState; });
    hub.on("MatchStateUpdated", (_, s) => { seen.state = s; });
    hub.on("LightPressed", () => { seen.lights++; });
    hub.on("RoundTimeUp", () => { seen.bells++; });
    hub.on("LogEntryAdded", (_, entry) => seen.log.push(entry.noiDung));
    hub.on("ConsensusScored", (_, color, points) => seen.events.push(["ghi", color, points]));
    hub.on("ConsensusCorrected", (_, color, from, to, count) => seen.events.push(["sửa", color, from, to, count]));
    await hub.start();
    await hub.invoke("SyncTournament", null);
    await hub.invoke("JoinCourt", "c1");
    return { hub, seen };
  }
  const { hub: clerk, seen } = await connect(token);
  const judges = [];
  for (let i = 1; i <= 5; i++) {
    const { id } = await api("POST", "trong-tai", { hoTen: "Giám định " + i, thuTuGiamDinh: i, courtId: "c1" });
    const { maThietBi } = await api("POST", `trong-tai/${id}/chon`, {}, null);
    judges.push({ id, device: maThietBi, hub: (await connect()).hub });
  }
  await clerk.invoke("SwitchCourtMatch", "c1", null, null, match, red, blue);

  const sync = () => clerk.invoke("JoinCourt", "c1");
  const patch = (changes, action = null) => clerk.invoke("PatchMatchState", "c1", match, seen.state.matchRunId,
    changes, { trangThai: seen.state.trangThai }, action);
  const adjust = (side, delta) =>
    clerk.invoke("ChangeMatchScore", "c1", match, seen.state.matchRunId, side, delta, null, null);
  const start = async (hiepHienTai = 1) => {
    await patch({ trangThai: "cho_bat_dau", hiepHienTai: 0, nguoiThang: null }, "restart");
    assert.equal(seen.state.donVuaGhi, undefined);
    await patch({ trangThai: "dang_thi", hiepHienTai });
    Object.assign(seen, { lights: 0, events: [], log: [], bells: 0 });
  };
  // Bấm đúng như máy giám định: dùng phiên đang chạy, hoặc phiên của đòn vừa làm trận tự kết thúc.
  const press = async (i, points, color = "do", session) => {
    const s = seen.state;
    const error = await judges[i].hub.invoke("PressLightForRound", "c1", match, s.hiepHienTai,
      session ?? s.pressSessionId ?? s.donVuaGhi?.phien ?? "", judges[i].id, color, points, null, judges[i].device);
    await sync();
    return error;
  };
  const vote = async (...votes) => {
    for (const [i, points] of votes) assert.equal(await press(i, points), null);
  };
  const saved = async () => {
    await patch({ nhacNhoDo: 0 }); // Lệnh của thư ký chờ mọi phiếu đã ghi xong.
    return (await api("GET", `matches/${match}/xem-lai`)).matchState;
  };

  await start();
  await vote([0, 1], [1, 1], [2, 2]);
  assert.equal(seen.state.diemChinhThucDo, 1);
  await vote([3, 2]);
  assert.equal(seen.state.diemChinhThucDo, 1, "2-2 thì giữ điểm đã ghi");
  await vote([4, 2]);
  assert.equal(seen.state.diemChinhThucDo, 2, "3 phiếu +2 thắng 2 phiếu +1");
  assert.deepEqual(seen.events, [["ghi", "do", 1], ["sửa", "do", 1, 2, 3]]);
  assert.equal(seen.lights, 5);
  assert.ok(seen.log.includes("✓ SỬA ĐIỂM: Đỏ +1 thành +2 (3/5 phiếu)"), seen.log.join("\n"));
  assert.equal((await saved()).diemChinhThucDo, 2);

  await start();
  await vote([0, 2], [1, 2], [2, 1]);
  assert.equal(seen.state.diemChinhThucDo, 2);
  await vote([3, 1]);
  assert.equal(seen.state.diemChinhThucDo, 2);
  await vote([4, 1]);
  assert.equal(seen.state.diemChinhThucDo, 1, "3 phiếu +1 thắng 2 phiếu +2");
  t.diagnostic("Số đông đổi điểm cả hai chiều, hòa phiếu thì giữ nguyên");

  await start();
  await vote([0, 1], [1, 1], [2, 2]);
  await sleep(WINDOW + 100);
  await vote([3, 2], [4, 2]);
  assert.equal(seen.state.diemChinhThucDo, 1, "Hết cửa sổ thì phiếu sau thuộc đòn mới");

  await start();
  await vote([0, 1], [1, 1], [2, 2]);
  const running = seen.state.pressSessionId;
  await patch({ trangThai: "tam_dung" });
  assert.equal(seen.state.donVuaGhi, undefined);
  for (const color of ["do", "xanh"]) assert.match(await press(3, 2, color, running), /đã dừng/);
  assert.match(await press(4, 2, "do", running), /đã dừng/);
  assert.equal(seen.lights, 3, "Đã tạm dừng thì không sáng đèn");
  assert.equal(seen.state.diemChinhThucDo, 1);
  t.diagnostic("Tạm dừng thì khóa phiếu ngay, giữ điểm đã ghi");

  await start();
  for (const delta of [3, 3, 2]) await adjust("do", delta);
  await vote([0, 2], [1, 2], [2, 1]);
  assert.deepEqual([seen.state.trangThai, seen.state.lyDoKetThuc], ["da_ket_thuc", "cach_biet_10_diem"]);
  const finishRequest = () => ({
    nguoiThangId: red, lyDoKetThuc: seen.state.lyDoKetThuc, courtId: "c1",
    expectedUpdatedAt: seen.state.capNhatLuc, matchRunId: seen.state.matchRunId,
  });
  const finishPath = `matches/${match}/finish`;
  const early = finishRequest();
  await assert.rejects(api("PUT", finishPath, early), /409 .*phiếu bổ sung/);
  await vote([3, 1], [4, 1]);
  assert.deepEqual([seen.state.trangThai, seen.state.nguoiThang, seen.state.diemChinhThucDo], ["tam_dung", null, 9]);
  await assert.rejects(api("PUT", finishPath, early), /409 .*trạng thái sân/);
  assert.equal((await api("GET", "matches"))[0].nguoiThangId, null);
  t.diagnostic("Chặn chốt sớm và chặn lệnh chốt 10–0 đã cũ sau khi điểm trở về 9–0");
  assert.ok(seen.state.thoiGianConLaiGiay > 0);
  await patch({ trangThai: "dang_thi" });
  assert.equal(seen.state.trangThai, "dang_thi");
  await start(3);
  await vote([0, 1], [1, 1], [2, 2]);
  assert.equal(seen.state.trangThai, "da_ket_thuc");
  await vote([3, 2], [4, 2]);
  assert.deepEqual([seen.state.trangThai, seen.state.lyDoKetThuc, seen.state.nguoiThang, seen.state.diemChinhThucDo],
    ["da_ket_thuc", "diem_vang", "do", 2]);
  t.diagnostic("Sửa điểm sau khi trận tự kết thúc: mất cách biệt 10 thì mở lại, điểm vàng giữ người thắng");

  // Hiệp cuối 0-1. Đòn +2 sát chuông đưa Đỏ lên dẫn 2-1, phiếu sau chuông không đổi được kết quả.
  await start(2);
  await adjust("xanh", 1);
  const last = seen.state.pressSessionId;
  await sleep((seen.state.thoiGianConLaiGiay - 0.6) * 1000 - (Date.now() - seen.state.capNhatDongHoLuc));
  await vote([0, 2], [1, 2], [2, 1]);
  for (let i = 0; i < 100 && seen.state.trangThai === "dang_thi"; i++) await sleep(20);
  assert.equal(seen.bells, 1);
  for (const i of [3, 4]) assert.match(await press(i, 1, "do", last), /đã dừng/);
  assert.equal(seen.lights, 3);
  assert.deepEqual([seen.state.trangThai, seen.state.lyDoKetThuc, seen.state.nguoiThang, seen.state.diemChinhThucDo],
    ["da_ket_thuc", "thang_diem", "do", 2]);
  t.diagnostic("Hết giờ thì khóa phiếu ngay và xét kết quả theo điểm đã ghi");
  await start();
  for (const delta of [3, 3, 2]) await adjust("do", delta);
  await vote([0, 2], [1, 2], [2, 1]);
  await sleep(WINDOW + 100);
  assert.equal((await api("PUT", finishPath, finishRequest())).nguoiThangId, red);
  t.diagnostic("Hết cửa sổ đồng thuận, được chốt khi vẫn đủ cách biệt 10 điểm");
});

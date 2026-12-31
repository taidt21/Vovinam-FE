import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { HubConnectionBuilder, LogLevel } from "@microsoft/signalr";
import { startTestApp } from "./backend.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

test("Chặn thao tác làm sai kết quả, danh sách đăng ký và đăng nhập", async (t) => {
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
  const api = async (method, path, data, expected, auth = token, device) => {
    const form = data instanceof FormData;
    const response = await fetch(app.origin + "/api/" + path, {
      method,
      headers: {
        ...(!form && data !== undefined && { "Content-Type": "application/json" }),
        ...(auth && { Authorization: "Bearer " + auth }),
        ...(device && { "X-Judge-Device": device }),
      },
      body: form ? data : JSON.stringify(data),
    });
    const text = await response.text();
    if (expected === undefined ? !response.ok : response.status !== expected)
      assert.fail([method, path, response.status, text.slice(0, 400)].join(" "));
    return text && response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  };
  const get = (path) => api("GET", path);
  const reason = (body) => Object.values(body.errors).flat().join(" ");
  const login = (username, password, expected) =>
    api("POST", "admin-auth/login", { username, password }, expected, null);
  const connect = async (jwt, court) => {
    const hub = new HubConnectionBuilder().withUrl(app.origin + "/hubs/match", { accessTokenFactory: () => jwt })
      .configureLogging(LogLevel.None).build();
    hubs.push(hub);
    const seen = { snapshot: null, match: null, quyen: null, turnsChanged: 0 };
    hub.on("CourtSnapshot", (_, s) => Object.assign(seen, { snapshot: s, match: s.matchState, quyen: s.quyenState }));
    hub.on("MatchStateUpdated", (_, s) => { seen.match = s; });
    hub.on("QuyenStateUpdated", (_, s) => { seen.quyen = s; });
    hub.on("QuyenTurnsChanged", () => { seen.turnsChanged++; });
    await hub.start();
    await hub.invoke("SyncTournament", null);
    await hub.invoke("JoinCourt", court);
    return { hub, seen };
  };

  token = (await login(app.username, app.password)).token;
  await api("PUT", "tournament", { ten: "Giải thử", soSan: 2, cuaSoDongThuanGiay: 1.5, tieuDeThe: "V" });

  await t.test("Lưu một mục cấu hình không đụng tới mục khác", async () => {
    const before = await get("tournament");
    await api("PUT", "tournament", { tieuDeThe: "THẺ VĐV" });
    await api("PUT", "tournament", { heSoVang: 9 });
    assert.deepEqual(await get("tournament"), { ...before, tieuDeThe: "THẺ VĐV", heSoVang: 9 });
    assert.equal(reason(await api("PUT", "tournament", { soSan: 0 }, 400)), "Số sân phải từ 1 đến 50.");
    assert.equal(reason(await api("PUT", "tournament", { ten: "  " }, 400)), "Hãy nhập tên giải.");
  });

  await t.test("Trọng tài: vị trí 1 đến 5, sửa đơn vị không đổi sân", async () => {
    const create = (extra, expected) => api("POST", "trong-tai", { hoTen: "Thử", courtId: "c2", ...extra }, expected);
    for (const thuTuGiamDinh of [0, 6]) assert.match(reason(await create({ thuTuGiamDinh }, 400)), /từ 1 đến 5/);
    const { id } = await create({ thuTuGiamDinh: 3 });
    const read = async () => (await get("trong-tai")).find((r) => r.id === id);
    await api("PUT", "trong-tai/" + id, { donVi: "CLB mới" }, 204);
    let row = await read();
    assert.deepEqual([row.hoTen, row.courtId, row.thuTuGiamDinh, row.donVi], ["Thử", "c2", 3, "CLB mới"]);
    await api("PUT", "trong-tai/" + id, { thuTuGiamDinh: 9 }, 400);
    await api("PUT", "trong-tai/" + id, { hoTen: " " }, 400);
    await api("PUT", "trong-tai/" + id, { thuTuGiamDinh: null }, 204);
    row = await read();
    assert.deepEqual([row.courtId, row.thuTuGiamDinh, row.donVi], ["c2", null, "CLB mới"]);
    await api("DELETE", "trong-tai/" + id);
  });

  const event = (ten, loai, extra = {}) => api("POST", "events",
    { ten, loai, gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", ...extra });
  const fight = await event("", "doi_khang", { hangCan: 45 });
  const solo = await event("Long hổ quyền", "quyen");
  const female = await event("Ngũ môn quyền", "quyen", { gioiTinh: "nu" });
  const older = await event("Tứ trụ quyền", "quyen", { nhomTuoi: 2 });
  const open = await event("Võ nhạc", "quyen", { gioiTinh: "hon_hop", nhomTuoi: 0, hinhThucThi: "doi" });
  const team = await api("POST", "dashboard/teams", { ten: "Đoàn A" });
  const profile = (hoTen, eventIds, extra = {}) =>
    ({ hoTen, namSinh: 2010, gioiTinh: "nam", nhomTuoi: 1, teamId: team.id, eventIds, ...extra });
  const athlete = async (...args) => (await api("POST", "dashboard/athletes", profile(...args))).id;

  await t.test("VĐV chỉ vào được nội dung đúng giới tính và nhóm tuổi", async () => {
    for (const wrong of [female, older])
      assert.match(await api("POST", "dashboard/athletes", profile("Sai", [solo.id, wrong.id]), 400),
        new RegExp("Không đúng giới tính hoặc nhóm tuổi.*" + wrong.ten));
    await api("POST", "dashboard/athletes", profile("Sai", [], { nhomTuoi: 7 }), 400);
    const id = await athlete("Đúng", [solo.id, open.id]);
    // Đổi giới tính thì đăng ký cũ không còn hợp lệ, phải bỏ trước.
    await api("PUT", "dashboard/athletes/" + id, profile("Đúng", [solo.id, open.id], { gioiTinh: "nu" }), 400);
    await api("PUT", "dashboard/athletes/" + id, profile("Đúng", [female.id, open.id], { gioiTinh: "nu" }), 204);
    assert.deepEqual((await get("dashboard/athletes")).find((a) => a.id === id).eventIds.sort(), [female.id, open.id].sort());
    await api("DELETE", "dashboard/athletes/" + id);
  });

  await t.test("Mỗi VĐV chỉ thi một nội dung đối kháng", async () => {
    const heavier = await event("", "doi_khang", { hangCan: 48 });
    const path = "dashboard/athletes/";
    const eventsOf = async (id) => (await get("dashboard/athletes")).find((a) => a.id === id).eventIds.sort();
    const both = [fight.id, heavier.id].sort();
    assert.match(await api("POST", "dashboard/athletes", profile("Hai", [solo.id, ...both]), 400),
      /chỉ được thi 1 nội dung đối kháng, đang có Đối kháng 45kg, Đối kháng 48kg/);
    const id = await athlete("Hai", [fight.id, solo.id]);
    assert.match(await api("PUT", path + id, profile("Hai", both), 400), /1 nội dung đối kháng/);
    await api("PUT", path + id, profile("Hai", [heavier.id]), 204); // đổi hạng cân thì được
    assert.deepEqual(await eventsOf(id), [heavier.id]);

    // Dữ liệu có từ trước: vẫn sửa được tên, nhưng chưa bỏ bớt thì không bốc thăm được hạng cân nào.
    app.sql(`INSERT INTO "Registrations" ("Id","AthleteId","EventId") VALUES (GEN_UUID(),CHAR_TO_UUID('${id}'),CHAR_TO_UUID('${fight.id}'));`);
    await api("PUT", path + id, profile("Hai Tên", both), 204);
    assert.deepEqual(await eventsOf(id), both);
    const other = await athlete("Đối thủ", [heavier.id]);
    const draw = (expected) => api("PUT", "matches/by-event/" + heavier.id,
      [{ id: randomUUID(), athleteRedId: id, athleteBlueId: other, vong: "Chung kết" }], expected);
    assert.match(await draw(409), /Chưa thể bốc thăm.*Hai Tên \(Đoàn A\)/);
    await api("PUT", path + id, profile("Hai Tên", [heavier.id]), 204);
    await draw(200);
    await api("PUT", "matches/by-event/" + heavier.id, [], 200);

    // Đổi quyền thành đối kháng cũng không được tạo ra VĐV có hai nội dung.
    const form = await event("Bài sẽ đổi", "quyen");
    await api("PUT", path + id, profile("Hai Tên", [heavier.id, form.id]), 204);
    const asFight = { ten: "", loai: "doi_khang", gioiTinh: "nam", nhomTuoi: 1, hinhThucThi: "ca_nhan", hangCan: 51 };
    assert.match(await api("PUT", "events/" + form.id, asFight, 409), /Hai Tên \(Đoàn A\)/);
    await api("PUT", path + id, profile("Hai Tên", [form.id]), 204);
    await api("PUT", "events/" + form.id, asFight, 204);
    for (const done of [id, other]) await api("DELETE", path + done);
    for (const done of [heavier.id, form.id]) await api("DELETE", "events/" + done);
  });

  await t.test("Cán bộ đoàn: đơn vị đã xóa thì báo rõ, không lỗi hệ thống", async () => {
    const good = { hoTen: "Trưởng đoàn", vaiTro: "truong_doan", teamId: team.id };
    const { id } = await api("POST", "can-bo-doan", good);
    for (const [method, path] of [["POST", "can-bo-doan"], ["PUT", "can-bo-doan/" + id]]) {
      assert.match(await api(method, path, { ...good, teamId: randomUUID() }, 400), /Không tìm thấy đơn vị/);
      await api(method, path, { ...good, hoTen: " " }, 400);
    }
  });

  await t.test("Ảnh tải lên phải là ảnh thật", async () => {
    const send = (path, content, name, expected) => {
      const form = new FormData();
      form.append("file", new Blob([content], { type: "image/png" }), name);
      return api("POST", path, form, expected);
    };
    const referee = await api("POST", "trong-tai", { hoTen: "Có ảnh", courtId: "c2" });
    const page = "<html><script>alert(1)</script></html>";
    for (const path of [`trong-tai/${referee.id}/anh`, "the-vdv-logos", `dashboard/teams/${team.id}/photo`])
      assert.match(await send(path, page, "anh.png", 400), /không phải ảnh/);
    assert.match(await send("the-vdv-logos", page, "logo.svg", 400), /không phải ảnh/);
    assert.match((await send(`trong-tai/${referee.id}/anh`, PNG, "anh.html")).anhDaiDien, /\.png$/);
    const { duongDan } = await send("the-vdv-logos", '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>', "logo.svg");
    const file = await fetch(app.origin + duongDan);
    assert.equal(file.status, 200);
    assert.match(file.headers.get("content-type"), /svg/);
    assert.match(file.headers.get("content-security-policy"), /default-src 'none'.*sandbox/);
    assert.equal(file.headers.get("x-content-type-options"), "nosniff");
    await api("DELETE", "trong-tai/" + referee.id);
  });

  const an = await athlete("An", [fight.id, solo.id]);
  const binh = await athlete("Bình", [fight.id, solo.id]);
  const clerk = await connect(token, "c1");
  const { hub, seen } = clerk;

  await t.test("Mở khóa hoặc xóa điểm của lượt quyền đã xong", async () => {
    const judges = [];
    for (let i = 1; i <= 5; i++) {
      const { id } = await api("POST", "trong-tai", { hoTen: "Giám định " + i, thuTuGiamDinh: i, courtId: "c1" });
      judges.push({ id, device: (await api("POST", `trong-tai/${id}/chon`, {}, 200, null)).maThietBi });
    }
    const orders = await api("PUT", "performance-orders/by-event/" + solo.id,
      [an, binh].map((athleteId, thuTu) => ({ athleteId, thuTu })));
    await hub.invoke("SetActiveMode", "c1", "quyen");
    const entry = { eventId: solo.id, athleteId: an, teamId: null };
    const query = `?eventId=${solo.id}&athleteId=${an}`;
    const turn = { ...entry, orderId: orders.find((o) => o.athleteId === an).id, courtId: "c1" };
    await hub.invoke("PublishQuyenState", "c1", { ...turn, trangThai: "cho_bat_dau" });
    await hub.invoke("PublishQuyenState", "c1", { ...turn, trangThai: "da_ket_thuc", expected: seen.quyen });
    for (const [i, judge] of judges.entries())
      await api("PUT", "quyen-judge-scores", { ...turn, giamKhaoId: judge.id, tenGiamKhao: "x", diem: 8 + i / 10 }, 200, null, judge.device);
    const results = async () => (await get("quyen-judge-scores/locked-results")).length;
    const doneRows = () => get("quyen-luot-hoan-thanh");
    await api("PUT", "quyen-judge-scores/lock", entry, 204);
    assert.match(await api("DELETE", "quyen-judge-scores" + query, undefined, 409), /đã khóa điểm/);
    const done = { ...entry, courtId: "c1", capNhatLuc: seen.quyen.capNhatLuc, lyDo: "hoan_thanh" };
    await api("POST", "quyen-luot-hoan-thanh", done, 204);
    assert.deepEqual([await results(), (await doneRows()).length], [5, 1]);

    // Còn trên sân: mở khóa được, lượt trở lại chưa xong nên phải chốt lại.
    const changes = seen.turnsChanged;
    await api("DELETE", "quyen-judge-scores/lock" + query, undefined, 204);
    assert.deepEqual([await results(), (await doneRows()).length], [0, 0]);
    assert.ok(seen.turnsChanged > changes);
    await api("POST", "quyen-luot-hoan-thanh", done, 409);
    await api("PUT", "quyen-judge-scores/lock", entry, 204);
    await api("POST", "quyen-luot-hoan-thanh", done, 204);

    // Đã rời sân: không ai chốt lại được nữa nên giữ nguyên kết quả.
    await api("POST", "quyen-luot-hoan-thanh/release", done);
    assert.match(await api("DELETE", "quyen-judge-scores/lock" + query, undefined, 409), /không còn trên sân/);
    assert.match(await api("DELETE", "quyen-judge-scores" + query, undefined, 409), /đã hoàn thành/);
    assert.deepEqual([await results(), (await doneRows()).length], [5, 1]);
  });

  const match = randomUUID();
  await t.test("Xem lại trận bỏ nhật ký lần mở trước, lý do thắng phải có trong danh sách", async () => {
    await api("PUT", "matches/by-event/" + fight.id, [{ id: match, athleteRedId: an, athleteBlueId: binh, vong: "Chung kết" }]);
    const patch = (changes, action = null) => hub.invoke("PatchMatchState", "c1", match, seen.match.matchRunId,
      changes, { trangThai: seen.match.trangThai }, action);
    const remind = () => hub.invoke("ChangeReminder", "c1", match, seen.match.matchRunId, "do", 1);
    const log = async () => (await get(`matches/${match}/xem-lai`)).log.map((r) => r.noiDung);
    await hub.invoke("SwitchCourtMatch", "c1", null, null, match, an, binh);
    await patch({ trangThai: "dang_thi", hiepHienTai: 1 });
    await remind();
    assert.ok((await log()).includes("Nhắc nhở Đỏ (1/3)"));
    await patch({ trangThai: "cho_bat_dau", hiepHienTai: 0, nhacNhoDo: 0 }, "restart");
    await hub.invoke("SwitchCourtMatch", "c1", match, seen.match.matchRunId, null, null, null);
    await hub.invoke("SwitchCourtMatch", "c1", null, null, match, an, binh);
    assert.deepEqual((await log()).filter((x) => x.includes("Nhắc nhở")), []);
    assert.match(app.sql(`SELECT COUNT(*) FROM "MatchLogEntries" WHERE "NoiDung" LIKE 'Nhắc nhở%';`), /\s1\s/,
      "Nhật ký cũ vẫn còn trong dữ liệu, chỉ không hiện ở lần thi này");

    await patch({ trangThai: "dang_thi", hiepHienTai: 1 });
    await patch({ trangThai: "da_ket_thuc", nguoiThang: "do", lyDoKetThuc: "bo_cuoc" });
    const finish = { nguoiThangId: an, courtId: "c1", matchRunId: seen.match.matchRunId, expectedUpdatedAt: seen.match.capNhatLuc };
    for (const lyDoKetThuc of ["điểm", "abc"])
      assert.match(JSON.stringify(await api("PUT", `matches/${match}/finish`, { ...finish, lyDoKetThuc }, 400)), /[Ll]ý do/);
    await api("PUT", `matches/${match}/finish`, { ...finish, lyDoKetThuc: "bo_cuoc" });
    const revise = (reasonCode, expected) => api("PUT", `matches/${match}/result-revision`,
      { action: "edit", expectedWinnerId: an, expectedReason: "bo_cuoc", winnerId: binh, reason: reasonCode }, expected);
    await revise("tùy ý", 400);
    await revise("boc_tham");
    const saved = (await get("matches")).find((m) => m.id === match);
    assert.deepEqual([saved.nguoiThangId, saved.lyDoKetThuc], [binh, "boc_tham"]);
  });

  await t.test("Cả hai VĐV cùng bị loại: sơ đồ vẫn đi tiếp và vẫn xếp hạng", async () => {
    const event8 = await event("", "doi_khang", { hangCan: 60 });
    const people = [];
    for (const name of "abcdefgh") people.push(await athlete("VĐV " + name, [event8.id]));
    const [a, b, c, d, e, f, g, h] = people;
    const [q1, q2, q3, q4, s1, s2, final] = Array.from({ length: 7 }, () => randomUUID());
    const row = (id, red, blue, nextMatchId, nextMatchSlot, vong) =>
      ({ id, athleteRedId: red, athleteBlueId: blue, nextMatchId, nextMatchSlot, vong });
    await api("PUT", "matches/by-event/" + event8.id, [
      row(q1, a, b, s1, "do", "Tứ kết"), row(q2, c, d, s1, "xanh", "Tứ kết"),
      row(q3, e, f, s2, "do", "Tứ kết"), row(q4, g, h, s2, "xanh", "Tứ kết"),
      row(s1, null, null, final, "do", "Bán kết"), row(s2, null, null, final, "xanh", "Bán kết"),
      row(final, null, null, null, null, "Chung kết"),
    ]);
    const none = "hai_ben_bi_loai", walkover = "khong_co_doi_thu";
    const read = async (id) => {
      const m = (await get("matches")).find((x) => x.id === id);
      return [m.athleteRedId, m.athleteBlueId, m.trangThai, m.nguoiThangId, m.lyDoKetThuc].map((x) => x ?? null);
    };
    const quick = (id, nguoiThangId, lyDoKetThuc = nguoiThangId ? "bo_cuoc" : none, expected) =>
      api("PUT", `matches/${id}/finish`, { nguoiThangId, lyDoKetThuc, courtId: null }, expected);
    const revise = async (id, change, expected = 204) => {
      const [, , , expectedWinnerId, expectedReason] = await read(id);
      return api("PUT", `matches/${id}/result-revision`, { expectedWinnerId, expectedReason, ...change }, expected);
    };
    const edit = (id, winnerId, expected) =>
      revise(id, { action: "edit", winnerId, reason: winnerId ? "bo_cuoc" : none }, expected);
    const replay = (id) => revise(id, { action: "replay" });
    const medals = async () => {
      const standings = await get("results/standings");
      const m = standings.doiKhang[event8.id];
      return m && [m.vang ?? null, m.bac.sort(), m.dong.sort()];
    };

    await quick(q1, null, "bo_cuoc", 400);
    await quick(q1, a, none, 400);
    await quick(q1, a, walkover, 400);
    await quick(s1, null, none, 409);
    await quick(q1, null);
    await quick(q1, null);
    assert.deepEqual(await read(q1), [a, b, "da_hoan_thanh", null, none]);
    assert.deepEqual(await read(s1), [null, null, "cho_thi", null, null], "Nhánh kia chưa thi thì vẫn chờ");
    await quick(q2, c);
    const s1Walkover = [null, c, "da_hoan_thanh", c, walkover];
    assert.deepEqual(await read(s1), s1Walkover, "Không còn đối thủ thì thắng luôn");
    assert.deepEqual(await read(final), [c, null, "cho_thi", null, null]);
    assert.match(await edit(s1, null, 409), /tự xong/);
    assert.match(await revise(s1, { action: "replay" }, 409), /tự xong/);

    // Sửa trận không người thắng thành có người thắng, rồi sửa lại.
    await edit(q1, a);
    assert.deepEqual([await read(s1), await read(final)],
      [[a, c, "cho_thi", null, null], [null, null, "cho_thi", null, null]]);
    await edit(q1, null);
    assert.deepEqual([await read(s1), (await read(final))[0]], [s1Walkover, c]);
    await replay(q1);
    assert.deepEqual([await read(s1), (await read(final))[0]], [[null, c, "cho_thi", null, null], null]);
    await quick(q1, null);
    assert.deepEqual([await read(s1), (await read(final))[0]], [s1Walkover, c]);

    // Cả nhánh dưới không còn ai: bán kết và chung kết tự xong.
    await quick(q3, null);
    assert.equal(await medals(), undefined);
    await quick(q4, null);
    assert.deepEqual(await read(s2), [null, null, "da_hoan_thanh", null, walkover]);
    assert.deepEqual(await read(final), [c, null, "da_hoan_thanh", c, walkover]);
    assert.deepEqual(await medals(), [c, [], []]);
    await edit(q4, g);
    assert.deepEqual([(await read(s2))[3], await read(final)], [g, [c, g, "cho_thi", null, null]]);

    // Chung kết trên sân, cả hai cùng bị loại: không có vàng, hai người cùng bạc.
    await hub.invoke("SwitchCourtMatch", "c1", null, null, final, c, g);
    const patch = (changes) => hub.invoke("PatchMatchState", "c1", final, seen.match.matchRunId,
      changes, { trangThai: seen.match.trangThai }, null);
    await patch({ trangThai: "dang_thi", hiepHienTai: 1 });
    await patch({ trangThai: "da_ket_thuc", nguoiThang: null, lyDoKetThuc: none });
    const live = { courtId: "c1", matchRunId: seen.match.matchRunId, expectedUpdatedAt: seen.match.capNhatLuc };
    await api("PUT", `matches/${final}/finish`, { ...live, nguoiThangId: c, lyDoKetThuc: "bo_cuoc" }, 409);
    await api("PUT", `matches/${final}/finish`, { ...live, nguoiThangId: null, lyDoKetThuc: none });
    assert.deepEqual(await medals(), [null, [c, g].sort(), []]);
    assert.match(await edit(q1, a, 409), /Vòng kế tiếp đã bắt đầu/);
    assert.deepEqual(await read(s1), s1Walkover, "Từ chối thì không đổi gì");
    await edit(final, g);
    const tally = async () => (await get("results/standings")).medalTally.find((x) => x.teamId === team.id);
    const before = await tally();
    assert.deepEqual(await medals(), [g, [c], []]);

    // Bán kết cùng bị loại: hai người cùng đồng, người ở nhánh kia vô địch.
    await replay(final);
    await edit(q1, a);
    await quick(s1, null);
    assert.deepEqual(await read(final), [null, g, "da_hoan_thanh", g, walkover]);
    assert.deepEqual(await medals(), [g, [], [a, c].sort()]);
    const after = await tally();
    assert.deepEqual([after.vang, after.bac, after.dong], [before.vang, before.bac - 1, before.dong + 2]);
  });

  await t.test("Đội thiếu hoặc thừa người thì chưa được bốc thăm", async () => {
    const other = await api("POST", "dashboard/teams", { ten: "Đoàn B" });
    const squad = await event("Đồng đội", "quyen", { hinhThucThi: "doi", soNguoiToiThieu: 2, soNguoiToiDa: 2 });
    const join = (name, teamId) => athlete(name, [squad.id], { teamId });
    await join("A1", team.id);
    for (const name of ["B1", "B2"]) await join(name, other.id);
    const path = "performance-orders/by-event/" + squad.id;
    const draw = (expected) => api("PUT", path, [team.id, other.id].map((teamId, thuTu) => ({ teamId, thuTu })), expected);
    assert.match(await draw(409), /mỗi đội cần 2 người, nhưng Đoàn A có 1 người\./);
    await join("A2", team.id);
    const extra = await join("B3", other.id);
    assert.match(await draw(409), /nhưng Đoàn B có 3 người\./);
    await api("DELETE", "dashboard/athletes/" + extra);
    assert.equal((await draw()).length, 2);
    await api("PUT", path + "?confirmReset=true", []);
  });

  await t.test("Sai mật khẩu nhiều lần thì phải chờ, tài khoản khác vẫn vào được", async () => {
    const account = { username: "thuky", tenHienThi: "Thư ký", courtId: "c1" };
    assert.match(reason(await api("POST", "ban-thu-ky-accounts", { ...account, password: "1234567" }, 400)), /8/);
    const { id } = await api("POST", "ban-thu-ky-accounts", { ...account, password: "12345678" });
    await api("PUT", "ban-thu-ky-accounts/" + id, { tenHienThi: "Thư ký", courtId: "c1", passwordMoi: "1234567" }, 400);
    for (let i = 0; i < 4; i++) await login("thuky", "sai" + i, 401);
    await login("thuky", "12345678", 200); // Đăng nhập đúng thì đếm lại từ đầu.
    for (let i = 0; i < 5; i++) await login("thuky", "sai" + i, 401);
    assert.match(await login("thuky", "12345678", 429), /thử lại sau (30|29) giây/);
    await login("ThuKy ", "sai", 429);
    await login(app.username, app.password, 200);
  });

  await t.test("Tệp phiếu hỏng không chặn máy chủ khởi động", async () => {
    const folder = join(dirname(app.dbPath), "pending-presses");
    const press = (court) => JSON.stringify({ Court: court, Match: randomUUID(), Run: "cu", Snapshot: null, Score: null,
      Press: { Id: randomUUID(), Luc: new Date().toISOString(), NoiDung: "thử", MatchTimeLabel: "", GiamDinhId: null } });
    await app.restart(() => {
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, "0000000000000000001-lac.press"), press("c2"));
    });
    token = (await login(app.username, app.password)).token;
    const broken = async (court) => (await connect(token, court)).seen.snapshot.pressBroken;
    assert.deepEqual([await broken("c1"), await broken("c2")], [false, true]);
    await app.restart(() => {
      writeFileSync(join(folder, "0000000000000000002-trong.press"), "");
      writeFileSync(join(folder, "0000000000000000003-dodang.press"), press("c1").slice(0, 40));
    });
    token = (await login(app.username, app.password)).token;
    assert.deepEqual([await broken("c1"), await broken("c2")], [true, true], "Không rõ của sân nào thì báo ở mọi sân");
    assert.deepEqual(readdirSync(folder).filter((f) => f.endsWith(".press")), []);
    assert.equal(readdirSync(join(folder, "hong")).length, 3);
  });
});

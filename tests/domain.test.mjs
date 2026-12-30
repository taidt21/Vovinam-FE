import { readFileSync } from "node:fs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Dùng chính bộ nạp TypeScript của dự án, không cần cài thêm test runner.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const load = (path) => server.ssrLoadModule("/src/" + path + ".ts");
const { generateBracket, numberDoiKhangMatches, distanceFromFinal, winnerLabel, isLastMatch } =
  await load("lib/domain/bracket");
const { individualOrders, squadOrders } = await load("lib/domain/performanceOrders");
const { medalOfPlace, placeInTie, xepHuyChuong } = await load("lib/domain/medals");
const { tinhDiemQuyenTongHop } = await load("lib/domain/quyenScoring");
const { toPositionedPresses, lightDisplayDurationMs } = await load(
  "lib/realtime/usePressedLights",
);
const { nhomTuoiFromWire, nhomTuoiToWire, compareNhomTuoi } =
  await load("lib/utils/nhomTuoi");
const { cardLayout } = await load("lib/pdf/cards/layout");
const { initialsOf, defaultPortrait } = await load("lib/utils/portrait");

test("Sơ đồ 0 đến 64 VĐV có đủ người, đúng số trận và thứ tự vòng", () => {
  for (let n = 0; n <= 64; n++) {
    const entrants = Array.from({ length: n }, (_, i) => ({ id: String(i) }));
    const event = { id: "dk", loai: "doi_khang", nhomTuoi: 1 };
    const matches = generateBracket(entrants, event.id);
    assert.equal(matches.length, Math.max(0, n - 1));
    if (n < 2) continue;
    const actual = matches
      .flatMap((m) => [m.athleteRedId, m.athleteBlueId])
      .filter(Boolean);
    assert.deepEqual(actual.sort(), entrants.map((a) => a.id).sort());
    assert.equal(matches.filter((m) => !m.nextMatchId).length, 1);
    const numbered = numberDoiKhangMatches([event], { dk: matches });
    const numbers = new Map(numbered.map(({ match, so }) => [match.id, so]));
    assert.equal(numbers.size, n - 1);
    const slots = new Set();
    for (const match of matches) {
      assert.ok(distanceFromFinal(match, matches) >= 0);
      if (!match.nextMatchId) {
        assert.equal(match.vong, "Chung kết");
        continue;
      }
      assert.ok(numbers.get(match.id) < numbers.get(match.nextMatchId));
      const slot = match.nextMatchId + match.nextMatchSlot;
      assert.ok(!slots.has(slot));
      slots.add(slot);
      assert.equal(
        winnerLabel(matches, numbers, match.nextMatchId, match.nextMatchSlot),
        "Thắng trận " + numbers.get(match.id),
      );
    }
  }
});
test("Trận cả hai cùng bị loại: ô vòng sau để trống, biết đâu là trận cuối cùng", () => {
  const match = (id, next, slot, extra) =>
    ({ id, nextMatchId: next, nextMatchSlot: slot, athleteRedId: null, athleteBlueId: null, trangThai: "cho_thi", ...extra });
  const pair = (red, blue) => ({ athleteRedId: red, athleteBlueId: blue });
  const done = (winner) => ({ trangThai: "da_hoan_thanh", nguoiThangId: winner });
  const draw = (first, second, final = {}) =>
    [match("1", "3", "do", first), match("2", "3", "xanh", second), match("3", null, null, final)];
  const [wait, last] = [pair("a", "b"), pair("c", "d")];

  let all = draw({ ...wait, ...done(null) }, last);
  assert.equal(winnerLabel(all, new Map([["1", 1], ["2", 2]]), "3", "do"), "Không có VĐV");
  assert.equal(winnerLabel(all, new Map([["1", 1], ["2", 2]]), "3", "xanh"), "Thắng trận 2");
  assert.deepEqual([true, false].map((won) => isLastMatch(all[1], all, won)), [true, true]);

  all = draw(wait, last);
  assert.deepEqual([true, false].map((won) => isLastMatch(all[1], all, won)), [false, false]);
  all = draw({ ...wait, ...done("a") }, last, { athleteRedId: "a" });
  assert.deepEqual([true, false].map((won) => isLastMatch(all[1], all, won)), [false, true]);
  assert.ok(isLastMatch(all[2], all, true));

  assert.deepEqual(xepHuyChuong({ vang: null, bac: ["a", "b"], dong: ["c"] }).map((x) => x.hang + x.id), ["2a", "2b", "3c"]);
});
test("Giữ số trận khi thứ tự nội dung và thứ tự dòng trong sơ đồ thay đổi", () => {
  const events = ["b", "a"].map(id => ({ id, loai: "doi_khang", nhomTuoi: 1, hangCan: 45, gioiTinh: "nam" }));
  const draw = (id, size) => generateBracket(Array.from({ length: size }, (_, i) => ({ id: String(i) })), id);
  const a = draw("a", 16), b = draw("b", 13);
  const ids = rows => rows.map(x => x.match.id);
  const first = ids(numberDoiKhangMatches(events, { a, b }));
  assert.equal(first.length, 27);
  assert.deepEqual(first.filter(id => a.some(m => m.id === id)), a.map(m => m.id));
  const reload = numberDoiKhangMatches(events.reverse(), { a: a.reverse(), b: b.reverse() });
  assert.deepEqual(ids(reload), first);
});

test("Bỏ qua nhánh bị đứt hoặc có vòng lặp", () => {
  for (const nextMatchId of ["a", "missing"]) {
    const match = { id: "a", nextMatchId };
    assert.equal(distanceFromFinal(match, [match]), -1);
    assert.deepEqual(
      numberDoiKhangMatches([{ id: "dk", loai: "doi_khang" }], { dk: [match] }),
      [],
    );
  }
});
test("Quyền cần đúng 5 điểm, cộng 3 điểm giữa và giữ độ chính xác", () => {
  const scores = [9.9, 8.11, 8.25, 7, 8.14];
  assert.equal(tinhDiemQuyenTongHop(scores), 24.5);
  assert.equal(tinhDiemQuyenTongHop(scores.slice(1)), null);
  assert.equal(tinhDiemQuyenTongHop([...scores, 8]), null);
  assert.deepEqual(scores, [9.9, 8.11, 8.25, 7, 8.14]);
  assert.equal(tinhDiemQuyenTongHop([1, 7.125, 7.25, 7.5, 10]), 21.875);
});
test("Lịch quyền tách cá nhân và đội, giữ đúng thứ tự và thành viên", () => {
  const people = [
    { id: "a", teamId: "t", eventIds: ["q", "d"] },
    { id: "b", teamId: "t", eventIds: ["q"] },
  ];
  const rows = [
    { athleteId: "a", eventId: "q", thuTu: 2 },
    { teamId: "t", eventId: "d", thuTu: 1 },
    { athleteId: "b", eventId: "q", thuTu: 1 },
  ];
  const solo = individualOrders(rows, people, [{ id: "q", tenDayDu: "Đơn luyện Quyền Nam" }]);
  assert.deepEqual(
    solo.q.map((a) => [a.id, a.noiDung[0]]),
    [["b", "Đơn luyện Quyền Nam"], ["a", "Đơn luyện Quyền Nam"]],
  );
  assert.equal(solo.d, undefined);
  assert.deepEqual(squadOrders(rows, people, [{ id: "t", ten: "A" }]).d, [
    { id: "squad-d-t", eventId: "d", ten: "Đội A", athleteIds: ["a"] },
  ]);
});
test("Đèn giám định theo vị trí và giới hạn thời gian", () => {
  assert.deepEqual(
    toPositionedPresses(
      [
        { id: "a", diem: 2 },
        { id: "b", diem: 1 },
        { id: "c", diem: 1 },
      ],
      { a: 5, b: 2 },
    ),
    [undefined, 1, undefined, undefined, 2],
  );
  assert.deepEqual([0, 1.5, 7, NaN].map(lightDisplayDurationMs), [500, 1500, 5000, 1500]);
});
test("Nhóm hỗn hợp dùng mã 0 và đứng đầu", () => {
  assert.equal(nhomTuoiFromWire(0), "hon_hop");
  for (const n of [0, 1, 2, 3, 4]) assert.equal(nhomTuoiToWire(nhomTuoiFromWire(n)), n);
  assert.deepEqual([3, 1, "hon_hop", 2].sort(compareNhomTuoi), ["hon_hop", 1, 2, 3]);
});
test("Thẻ A4 có 4 ô mặc định, chặn kích thước vượt lề", () => {
  assert.deepEqual(cardLayout(94.5, 131), {
    cardW: 94.5,
    cardH: 131,
    cols: 2,
    rows: 2,
    moiTrang: 4,
  });
  assert.deepEqual(cardLayout(999, 999), {
    cardW: 194,
    cardH: 281,
    cols: 1,
    rows: 1,
    moiTrang: 1,
  });
  assert.equal(cardLayout(NaN, -1).cardW, 20);
});
test("Tên Việt và ảnh mặc định khi thiếu ảnh cá nhân", () => {
  assert.equal(initialsOf(" Nguyễn Thị Hồng  "), "H");
  assert.equal(initialsOf(" "), "?");
  assert.equal(defaultPortrait("nu", "/fallback"), "/vdv-nu.jpg");
  assert.equal(defaultPortrait(undefined, "/fallback"), "/fallback");
});

test("Đánh số đủ 330 trận trong 22 nội dung của bộ dữ liệu gốc", () => {
  const rows = JSON.parse(
    readFileSync(new URL("./fixtures/match.json", import.meta.url), "utf8"),
  );
  const groups = Object.groupBy(rows, (match) => match.eventId);
  const events = Object.keys(groups).map((id, i) => ({
    id,
    loai: "doi_khang",
    nhomTuoi: 1 + Math.floor(i / 6),
    hangCan: 30 + (i % 6),
  }));
  assert.equal(events.length, 22);
  const schedule = numberDoiKhangMatches(events, groups);
  const numbers = new Map(schedule.map(({ match, so }) => [match.id, so]));
  assert.equal(numbers.size, 330);
  for (const [i, row] of schedule.entries()) {
    assert.equal(row.so, i + 1);
    if (row.match.nextMatchId) assert.ok(row.so < numbers.get(row.match.nextMatchId));
    if (i) assert.ok(schedule[i - 1].event.nhomTuoi <= row.event.nhomTuoi);
  }
});

test("Tiêu đề báo cáo và sơ đồ không lặp tiền tố", async () => {
  const { reportTitle, bracketTitle } = await load("lib/utils/printTitles");
  assert.equal(reportTitle(" Giải Vovinam "), "Giải Vovinam");
  assert.equal(reportTitle("GIẢI MỞ RỘNG"), "GIẢI MỞ RỘNG");
  assert.equal(reportTitle("Hà Nội"), "Giải Hà Nội");
  assert.equal(reportTitle(), "Giải Vovinam");
  const event = { tenDayDu: "Đối kháng Nam - dưới 45kg", nhomTuoi: 1 };
  assert.equal(bracketTitle(event), "Đối kháng Nam - dưới 45kg · Nhóm tuổi 1");
  assert.equal(bracketTitle(event, " - "), "Đối kháng Nam - dưới 45kg - Nhóm tuổi 1");
});

test("Lịch đối kháng phân biệt sân bận, trận chờ, đủ VĐV và đã chốt", async () => {
  const { scheduleStatus, nhanVong } = await load(
    "pages/BanThuKy/tabs/doiKhang/scheduleStatus",
  );
  const courts = { c1: { trangThai: "tam_dung" }, c2: { trangThai: "cho_bat_dau" } };
  const { rowStatus, trueCourtBusy } = scheduleStatus(courts, "c1");
  assert.equal(trueCourtBusy, true);
  assert.equal(scheduleStatus(courts, "c2").courtHasPendingStart, true);
  assert.equal(
    rowStatus({ match: { courtId: "c1", trangThai: "da_hoan_thanh" } }),
    "da_xong",
  );
  assert.equal(rowStatus({ match: { courtId: "c2" } }), "dang_thi");
  assert.equal(rowStatus({ match: { athleteRedId: "a" } }), "cho_xac_dinh");
  assert.equal(rowStatus({ match: { athleteRedId: "a", athleteBlueId: "b" } }), "san_sang");
  assert.deepEqual(["Vòng 32", "Vòng 16", "Chung kết"].map(nhanVong), [
    "Vòng loại",
    "Vòng loại",
    "Chung kết",
  ]);
});

test("Gọi y tế giữ đồng hồ, hủy không tăng số lượt, đúng ngưỡng 3/hiệp và 5/trận", async () => {
  const { medicalActions } = await load("pages/BanThuKy/tabs/doiKhang/medicalActions");
  for (const [side, other, suffix] of [
    ["do", "xanh", "Do"],
    ["xanh", "do", "Xanh"],
  ]) {
    const patches = [];
    const round = "soLanYTeHiep" + suffix,
      match = "soLanYTe" + suffix;
    const actions = (r, t, status = "y_te") =>
      medicalActions(
        { trangThai: status, dangGoiYTe: side, [round]: r, [match]: t },
        (p) => patches.push(p),
      );
    actions(0, 0, "dang_thi").goiYTe(side);
    assert.deepEqual(patches.pop(), {
      trangThai: "y_te",
      dangGoiYTe: side,
    });
    actions(1, 2).huyGoiYTe();
    assert.deepEqual(patches.pop(), {
      trangThai: "tam_dung",
      dangGoiYTe: null,
    });
    actions(1, 3).vdvOnTiepTuc();
    assert.deepEqual(patches.pop(), {
      trangThai: "tam_dung",
      dangGoiYTe: null,
      [round]: 2,
      [match]: 4,
    });
    for (const [r, t] of [
      [2, 2],
      [0, 4],
    ]) {
      actions(r, t).vdvOnTiepTuc();
      assert.deepEqual(patches.pop(), {
        trangThai: "da_ket_thuc",
        dangGoiYTe: null,
        nguoiThang: other,
        lyDoKetThuc: "qua_so_lan_goi_y_te",
        [round]: r + 1,
        [match]: t + 1,
      });
    }
    actions(0, 0).xinThuaTrongYTe();
    assert.equal(patches.pop().nguoiThang, other);
    actions(1, 1, "da_ket_thuc").vdvOnTiepTuc();
    assert.equal(patches.length, 0);
  }
});

test("Đồng hồ chỉ về 0 khi thật sự hết giờ, không nhảy số lúc tạm dừng", async () => {
  const { tinhThoiGianConLai } = await load("lib/realtime/liveMatchStore");
  const left = (trangThai, giay, daTroi = 0) =>
    tinhThoiGianConLai({
      trangThai,
      thoiGianConLaiGiay: giay,
      capNhatDongHoLuc: Date.now() - daTroi * 1000,
    });
  assert.equal(left("dang_thi", 60, 59.6), 1);
  assert.equal(left("dang_thi", 60, 60.1), 0);
  assert.equal(left("dang_thi", 60, -0.3), 60);
  assert.equal(left("tam_dung", 42.3), left("dang_thi", 60, 17.7));
});

test("Hạng cân và số người mỗi đội ghép từ các cột riêng", async () => {
  const { moTaHangCan } = await load("pages/ThietLapGiai/eventLabels");
  const { hangCanLabel, soNguoiLabel } = await load("lib/utils/eventLabels");
  for (const [kieuHangCan, hangCan, canTu, nhan, phu, thuTu, label] of [
    ["duoi", 42, 39, "Dưới 42 kg", "trên 39 kg", -1, "dưới 42kg (trên 39kg)"],
    ["duoi", 30, null, "Dưới 30 kg", "", -1, "dưới 30kg"],
    ["dung", 45, null, "45 kg", "", 0, "45kg"],
    ["tren", 60, null, "Trên 60 kg", "", 1, "trên 60kg"],
    ["dung", null, null, "Chưa đặt hạng cân", "", 0, ""],
  ]) {
    const event = { kieuHangCan, hangCan, canTu };
    assert.deepEqual(moTaHangCan(event), { nhan, phu, thuTu });
    assert.equal(hangCanLabel(event), label);
  }
  for (const [soNguoiToiThieu, soNguoiToiDa, label] of [
    [4, 6, "4–6 người"], [5, 5, "5 người"], [4, null, "ít nhất 4 người"], [null, 6, "tối đa 6 người"], [null, null, ""],
  ])
    assert.equal(soNguoiLabel({ soNguoiToiThieu, soNguoiToiDa }), label);
});

test("Phân hạng khi đồng điểm: tự điền người cuối, đổi chỗ khi chọn lại", () => {
  const two = ["a", "b"];
  let order = placeInTie([null, null], "b", 0, two);
  assert.deepEqual(order, ["b", "a"]);
  order = placeInTie(order, "a", 0, two);
  assert.deepEqual(order, ["a", "b"]);

  const three = ["a", "b", "c"];
  order = placeInTie([null, null, null], "a", 1, three);
  assert.deepEqual(order, [null, "a", null]);
  // Người bị thay chỗ trở lại trạng thái chưa xếp, không tự nhận hạng khác.
  order = placeInTie(order, "b", 1, three);
  assert.deepEqual(order, [null, "b", null]);
  order = placeInTie(order, "c", 2, three);
  assert.deepEqual(order, ["a", "b", "c"]);
  assert.deepEqual(placeInTie(order, "a", 1, three), ["b", "a", "c"]);

  assert.deepEqual([1, 2, 3, 4, 5].map((p) => medalOfPlace(p, true)), [1, 2, 3, 3, null]);
  assert.equal(medalOfPlace(4, false), null);
});

test("Trận kế tiếp của sân không bị trận chốt nhanh ở cuối lịch kéo đi", async () => {
  const { nextCourtMatch } = await load("pages/BanThuKy/helpers");
  const rows = (...done) => Array.from({ length: 50 }, (_, i) => ({
    so: i + 1,
    match: { trangThai: done.includes(i + 1) ? "da_hoan_thanh" : "cho_thi", athleteRedId: "a", athleteBlueId: "b" },
  }));
  const one = [{ id: "c1" }];
  const two = [{ id: "c1" }, { id: "c2" }];
  const next = (...args) => nextCourtMatch(...args)?.so;
  assert.equal(next(rows(1, 2, 50), one, "c1", null), 3);
  assert.equal(next(rows(1, 2, 50), one, "c1", 2), 3);
  assert.deepEqual([next(rows(1, 2, 50), two, "c1", null), next(rows(1, 2, 50), two, "c2", null)], [3, 4]);
  const waiting = rows(1, 2);
  waiting[2].match.athleteBlueId = null; // Chưa biết đối thủ thì chưa đưa ra sân.
  assert.equal(next(waiting, one, "c1", 2), 4);
  assert.equal(next(rows(...Array.from({ length: 50 }, (_, i) => i + 1)), one, "c1", null), undefined);
});

test("Màn hình xem lại lấy kết quả đang có hiệu lực, không lấy lúc trận vừa dừng", async () => {
  const { ketQuaXemLai } = await load("pages/BanThuKy/helpers");
  const match = { athleteRedId: "a", athleteBlueId: "b", nguoiThangId: "b", lyDoKetThuc: "boc_tham" };
  assert.deepEqual(ketQuaXemLai(match, { nguoiThang: "do" }), { nguoiThang: "xanh", lyDo: "boc_tham", daSua: true });
  assert.equal(ketQuaXemLai({ ...match, lyDoKetThuc: "thang_diem" }, { nguoiThang: "xanh", lyDoKetThuc: null }).daSua, false);
  assert.equal(ketQuaXemLai({ ...match, lyDoKetThuc: "bo_cuoc" }, { nguoiThang: "xanh", lyDoKetThuc: "bo_cuoc" }).daSua, false);
});

test("Điểm quyền đã khóa vẫn đủ 5 ô khi giám định đã đổi ghế", async () => {
  const { xepPhieuVaoGhe } = await load("lib/domain/quyenScoring");
  const scores = ["a", "b", "c", "d", "e"].map((giamKhaoId) => ({ giamKhaoId }));
  const names = (...args) => xepPhieuVaoGhe(...args).map((s) => s?.giamKhaoId);
  assert.deepEqual(names(scores, { a: 5, b: 4, c: 3, d: 2, e: 1 }, false), ["e", "d", "c", "b", "a"]);
  const changed = { a: 1, b: 2, moi: 3, d: 4, e: 5 };
  assert.deepEqual(names(scores, changed, true), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(names(scores, changed, false), ["a", "b", undefined, "d", "e"]);
});

test("Lỗi nhập liệu từ máy chủ hiện bằng tiếng Việt", async () => {
  const { validationMessage } = await load("lib/api/api");
  assert.equal(validationMessage(null), null);
  assert.equal(validationMessage({ SoSan: ["Số sân phải từ 1 đến 50."], dto: ["The dto field is required."] }), "Số sân phải từ 1 đến 50.");
  assert.match(validationMessage({ $: ["The JSON value could not be converted"] }), /^Dữ liệu nhập chưa hợp lệ/);
});

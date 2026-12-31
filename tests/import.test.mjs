import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import * as XLSX from "xlsx";
import { startTestApp } from "./backend.mjs";

// Tệp do trang quản trị web xuất ra (tournament-export.php), dữ liệu giả và không có ảnh.
const WEB_FILE = readFileSync(new URL("./fixtures/dang-ky-tu-web.xlsx", import.meta.url));
// Tệp cùng dữ liệu do bản web trước xuất, tên quyền bị cắt chỉ còn tên bài.
const OLD_WEB_FILE = readFileSync(new URL("./fixtures/dang-ky-tu-web-cu.xlsx", import.meta.url));
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

const EVENT_HEADER = ["Loại", "Tên nội dung", "Hình thức thi", "Giới tính", "Nhóm tuổi", "Hạng cân",
  "Số người tối thiểu", "Số người tối đa", "Thời gian tham chiếu"];
const ATHLETE_HEADER = ["Đơn vị", "Họ tên", "Năm sinh", "Giới tính", "Nhóm tuổi", "Nội dung", "Link ảnh"];

function excel(sheets) {
  const book = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets))
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
  return XLSX.write(book, { bookType: "xlsx", type: "array" });
}

function sheetsOf(file) {
  const book = XLSX.read(file);
  return Object.fromEntries(book.SheetNames.map((name) => [
    name, XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: "", blankrows: false })]));
}

// Máy chủ ảnh giả lập trang web. Trả lời chậm để thấy các ảnh được tải cùng lúc.
async function startPhotoServer() {
  const photos = { hits: 0, busy: 0, mostBusy: 0, mode: "ok" };
  const server = createServer(async (request, response) => {
    photos.hits++;
    if (photos.mode === "down") return request.socket.destroy();
    photos.mostBusy = Math.max(photos.mostBusy, ++photos.busy);
    await new Promise((resolve) => setTimeout(resolve, 60));
    photos.busy--;
    if (request.url.includes("mat")) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": "image/png" }).end(PNG);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  return Object.assign(photos, {
    url: (name, version = 1) => `${origin}/wp-content/uploads/${name}.png?v=${version}`,
    close: () => server.close(),
  });
}

test("Nhập Excel từ web, xem trước và nâng cấp dữ liệu cũ", async (t) => {
  process.env.AthleteImages__TrustedLocalHosts__0 = "127.0.0.1";
  const photos = await startPhotoServer();
  const app = await startTestApp().catch((error) => {
    photos.close();
    throw error;
  });
  t.after(async () => {
    photos.close();
    await app.close();
  });

  let token;
  const api = async (method, path, data, expected) => {
    const form = data instanceof FormData;
    const response = await fetch(app.origin + "/api/" + path, {
      method,
      headers: {
        ...(token && { Authorization: "Bearer " + token }),
        ...(!form && data !== undefined && { "Content-Type": "application/json" }),
      },
      body: form ? data : JSON.stringify(data),
      signal: AbortSignal.timeout(30000),
    });
    const text = await response.text();
    if (expected === undefined ? !response.ok : response.status !== expected)
      assert.fail([method, path, response.status, text.slice(0, 400)].join(" "));
    return text && response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  };
  const get = (path) => api("GET", path);
  const login = async () => {
    const { username, password } = app;
    token = undefined;
    token = (await api("POST", "admin-auth/login", { username, password })).token;
  };
  const importAll = (content, { preview = false, updateExisting = false, expected } = {}) => {
    const form = new FormData();
    form.append("file", new Blob([Buffer.isBuffer(content) ? content : excel(content)]), "thu.xlsx");
    return api("POST", `import/registration?preview=${preview}&updateExisting=${updateExisting}`, form, expected);
  };
  const importEvents = (content, options) => importAll(content, { updateExisting: true, ...options });
  const reset = () => api("DELETE", "admin/reset-all");
  // Toàn bộ dữ liệu đăng ký. Chỉ nội dung thi có thứ tự dòng cố định.
  const snapshot = async () => {
    const [events, teams, staff, athletes] = await Promise.all(
      ["events", "dashboard/teams", "can-bo-doan", "dashboard/athletes"].map(get));
    const sorted = (rows) => rows.sort((a, b) => a.id.localeCompare(b.id));
    return { events, teams: sorted(teams), staff: sorted(staff),
      athletes: sorted(athletes.map((a) => ({ ...a, eventIds: a.eventIds.sort() }))) };
  };
  const byName = (rows, name) => rows.find((r) => r.hoTen === name);
  await login();

  await t.test("Quy tắc của một nội dung thi", async () => {
    const make = (extra, expected) => api("POST", "events",
      { ten: "", loai: "quyen", gioiTinh: "nam", nhomTuoi: 2, hinhThucThi: "ca_nhan", ...extra }, expected);
    const names = async (extra) => {
      const { ten, tenDayDu, tenNgan } = await make(extra);
      return [ten, tenDayDu, tenNgan];
    };
    const fight = { loai: "doi_khang", hangCan: 42 };
    assert.deepEqual(await names({ ...fight, ten: "tên thừa" }), ["", "Đối kháng Nam - 42kg", "Đối kháng 42kg"]);
    assert.deepEqual(await names({ ...fight, kieuHangCan: "duoi", canTu: 39 }),
      ["", "Đối kháng Nam - dưới 42kg (trên 39kg)", "Đối kháng dưới 42kg (trên 39kg)"]);
    assert.deepEqual(await names({ ...fight, kieuHangCan: "tren", canTu: 39, gioiTinh: "nu" }),
      ["", "Đối kháng Nữ - trên 42kg", "Đối kháng trên 42kg"]);
    assert.deepEqual(await names({ ten: " Đơn luyện  Long hổ quyền Nam " }),
      Array(3).fill("Đơn luyện Long hổ quyền Nam"));
    assert.deepEqual(await names({ ten: "Tinh hoa võ Việt Nam" }),
      Array(3).fill("Tinh hoa võ Việt Nam"));
    const team = { ten: "Võ nhạc số 1", hinhThucThi: "doi" };
    assert.deepEqual(await names(team), Array(3).fill("Võ nhạc số 1"));
    assert.deepEqual(await names({ ...team, gioiTinh: "hon_hop", nhomTuoi: 0, soNguoiToiThieu: 8, soNguoiToiDa: 8 }),
      Array(3).fill("Võ nhạc số 1"));
    // Sửa giới tính, hình thức thi không làm đổi tên.
    const kept = await make({ ten: "Đơn luyện Bài Q Nam" });
    await api("PUT", "events/" + kept.id, { ...kept, gioiTinh: "nu", hinhThucThi: "doi" }, 204);
    assert.equal((await get("events")).find((e) => e.id === kept.id).tenDayDu, "Đơn luyện Bài Q Nam");
    await make({ ...fight, nhomTuoi: 3 }); // cùng hạng cân nhưng khác nhóm tuổi

    for (const [extra, status, message] of [
      [fight, 409, /đã có nội dung/],
      [{ ten: "ĐƠN LUYỆN LONG HỔ QUYỀN" }, 409, /đã có nội dung/],
      [{ ten: "võ nhạc số 1" }, 409, /đã có nội dung/], // khác hình thức thi nhưng trùng tên
      [{ loai: "doi_khang" }, 400, /phải có hạng cân/],
      [{ ...fight, kieuHangCan: "duoi", canTu: 42 }, 400, /nhỏ hơn hạng cân/],
      [{ ...fight, gioiTinh: "hon_hop" }, 400, /Chỉ quyền đồng đội/],
      [{ ten: "Bài A", gioiTinh: "hon_hop" }, 400, /Chỉ quyền đồng đội/],
      [{ ten: "Bài A", nhomTuoi: 0 }, 400, /Chỉ quyền đồng đội/],
      [{ ...fight, nhomTuoi: 0 }, 400, /Chỉ quyền đồng đội/],
      [{ ten: "Bài A", nhomTuoi: 5 }, 400, /Nhóm tuổi/],
      [{ ten: " " }, 400, /Thiếu tên/],
      [{ ten: "A; B" }, 400, /chấm phẩy/],
      [{ ...team, ten: "Bài B", soNguoiToiThieu: 5, soNguoiToiDa: 6 }, 400, /một số cố định, đang ghi 5–6 người/],
      [{ ...team, ten: "Bài B", soNguoiToiDa: 5 }, 400, /một số cố định, đang ghi tối đa 5 người/],
    ]) assert.match(await make(extra, status), message, JSON.stringify(extra));
  });

  await t.test("Nhập nội dung thi: xem trước không ghi, giữ thứ tự, đọc được tệp kiểu cũ", async () => {
    await reset();
    const rows = [
      ["Đối kháng", "", "Cá nhân", "Nam", 2, "trên 54kg"],
      ["Quyền", "Zeta quyền", "", "Nữ", "Nhóm tuổi 2"],
      ["Đối kháng", "", "", "Nam", 2, "39 - 42 kg"],
      ["Quyền", "Alpha quyền", "Đồng đội", "Hỗn hợp", "Hỗn hợp", "", 4, 4, 120],
      ["Đối kháng", "", "", "Nam", 2, 45],
    ];
    const file = { "Nội dung": [EVENT_HEADER, ...rows] };
    const before = await snapshot();
    const seen = await importEvents(file, { preview: true });
    assert.deepEqual([seen.xemTruoc, seen.noiDungMoi, seen.dongNoiDung.length], [true, 5, 5]);
    assert.deepEqual(await snapshot(), before, "Xem trước không được ghi gì");

    const done = await importEvents(file);
    assert.deepEqual({ ...done, xemTruoc: true }, seen, "Nhập thật phải giống xem trước");
    const events = await get("events");
    assert.deepEqual(events.map((e) => e.tenDayDu), ["Đối kháng Nam - trên 54kg", "Zeta quyền",
      "Đối kháng Nam - dưới 42kg (trên 39kg)", "Alpha quyền", "Đối kháng Nam - 45kg"]);
    const team = () => get("events").then((all) => {
      const { nhomTuoi, soNguoiToiThieu, soNguoiToiDa, thoiGianBaiGiay } = all[3];
      return [nhomTuoi, soNguoiToiThieu, soNguoiToiDa, thoiGianBaiGiay];
    });
    assert.deepEqual(await team(), [0, 4, 4, 120]);

    const again = await importEvents(file);
    assert.deepEqual([again.noiDungMoi, again.noiDungCapNhat], [0, 0]);
    assert.ok(again.dongNoiDung.every((r) => r.trangThai === "da_co" && r.ghiChu === ""));

    // Ô trống giữ số cũ, số khác thì đổi, ghi 0 thì bỏ.
    const change = (...cells) => ({ "Nội dung": [EVENT_HEADER, ["Quyền", "Alpha quyền", "Đồng đội", "Hỗn hợp", "Hỗn hợp", "", ...cells]] });
    const changed = await importEvents(change(8, 8, ""));
    assert.match(changed.dongNoiDung[0].ghiChu, /Số người: 4 người → 8 người\./);
    assert.match((await importEvents(change(8, 9, ""))).dongNoiDung[0].ghiChu, /một số cố định, đang ghi 8–9 người/);
    assert.equal(changed.noiDungNgoaiTep.length, 4);
    assert.deepEqual(await team(), [0, 8, 8, 120]);
    assert.equal((await importEvents(change("", "", 0))).noiDungCapNhat, 1);
    assert.deepEqual(await team(), [0, 8, 8, null]);

    // Cùng nội dung mà tên trong tệp dài hơn thì lấy tên trong tệp. Tên đối kháng cũ gộp cả hạng cân.
    const old = await importEvents({ "Nội dung thi": [
      ["Tên nội dung", "Loại", "Giới tính", "Hình thức thi", "Nhóm tuổi", "Hạng cân"],
      ["Đối kháng Nam - trên 54kg", "Đối kháng", "Nam", "", 2, 54],
      ["Đơn luyện Zeta quyền Nữ", "Quyền", "Nữ", "Cá nhân", 2],
      ["Đối kháng Nữ - Trên 33kg đến 36kg", "Đối kháng", "Nữ", "", 2, ""],
    ] });
    assert.deepEqual(old.dongNoiDung.map((r) => r.trangThai), ["da_co", "cap_nhat", "moi"]);
    assert.match(old.dongNoiDung[1].ghiChu, /Tên: Zeta quyền → Đơn luyện Zeta quyền Nữ/);
    assert.deepEqual((await get("events")).slice(5).map((e) => [e.kieuHangCan, e.hangCan, e.canTu]), [["duoi", 36, 33]]);

    const bad = await importEvents({ "Nội dung": [EVENT_HEADER,
      ["Đối kháng", "", "", "Nam", 3],
      ["Đối kháng", "", "", "Nam", 3, "nặng"],
      ["Đối kháng", "", "", "Hỗn hợp", 3, "50kg"],
      ["Quyền", "Bài A", "", "Nam", "Hỗn hợp"],
      ["Quyền", "Bài A", "", "Nam", 9],
      ["Quyền", "", "", "Nam", 3],
      ["Quyền", "Bài A", "Đồng đội", "Nam", 3, "", 5, 3],
      ["Quyền", "Bài A", "Đồng đội", "Nam", 3, "", "ba"],
      ["Múa", "Bài A", "", "Nam", 3],
      ["Quyền", "Bài B", "", "Nam", 3],
      ["Quyền", "Đơn luyện Bài B Nam", "", "Nam", 3],
    ] });
    assert.deepEqual(bad.dongNoiDung.map((r) => r.trangThai), [...Array(9).fill("loi"), "moi", "loi"]);
    [/phải có hạng cân/, /Không đọc được hạng cân "nặng"/, /Chỉ quyền đồng đội/, /Chỉ quyền đồng đội/, /Nhóm tuổi "9"/,
      /Thiếu tên/, /một số cố định/, /"ba" phải là số/, /Loại "Múa"/, /^$/, /Trùng với dòng 11\./]
      .forEach((message, i) => assert.match(bad.dongNoiDung[i].ghiChu, message));

    assert.match(await importEvents({ "Nội dung": [["Loại", "Tên nội dung"], ["Quyền", "A"]] }, { expected: 400 }), /thiếu cột bắt buộc "Giới tính"/);
    assert.match(await importEvents({ A: [["x"]], B: [["x"]] }, { expected: 400 }), /Không tìm thấy sheet "Nội dung"/);
    assert.match(await importEvents(Buffer.from("không phải Excel"), { expected: 400 }), /đuôi \.xlsx/);
  });

  await t.test("Dòng lỗi không giữ chỗ của nội dung hợp lệ cùng tên", async () => {
    await reset();
    const row = (time, min = 3, max = 3) => ["Quyền", "Bài thử", "Đồng đội", "Nam", 1, "", min, max, time];
    const file = { "Nội dung": [EVENT_HEADER, row("sai"), row(90), row("sai"), row(100)] };
    const preview = await importEvents(file, { preview: true });
    assert.deepEqual(preview.dongNoiDung.map(r => r.trangThai), ["loi", "moi", "loi", "loi"]);
    assert.match(preview.dongNoiDung[3].ghiChu, /Trùng với dòng 3/);
    const saved = await importEvents(file);
    assert.deepEqual(saved.dongNoiDung, preview.dongNoiDung);
    assert.equal((await get("events"))[0].thoiGianBaiGiay, 90);
    const update = await importEvents({ "Nội dung": [EVENT_HEADER, row(120, 5, ""), row(110, 4, 4)] });
    assert.deepEqual(update.dongNoiDung.map(r => r.trangThai), ["loi", "cap_nhat"]);
    assert.equal((await get("events"))[0].thoiGianBaiGiay, 110);
  });

  await t.test("Nhập tệp do web xuất ra", async () => {
    await reset();
    const empty = await snapshot();
    const seen = await importAll(WEB_FILE, { preview: true });
    assert.deepEqual(await snapshot(), empty, "Xem trước không được ghi gì");
    assert.deepEqual([seen.noiDungMoi, seen.donViMoi, seen.canBo, seen.vdv], [17, 3, 3, 11]);
    const done = await importAll(WEB_FILE);
    assert.deepEqual({ ...done, xemTruoc: true }, seen, "Nhập thật phải giống xem trước");
    assert.deepEqual([done.canhBao, done.canhBaoAnh], [[], []]);
    assert.ok([...done.dongNoiDung, ...done.dongVdv].every((r) => r.trangThai === "moi"), JSON.stringify(done));

    // Mỗi VĐV phải có đúng các nội dung ghi trong tệp, theo tên do web ghép.
    const { events, teams, athletes, staff } = await snapshot();
    const web = sheetsOf(WEB_FILE);
    assert.equal(web["VĐV"].length - 1, athletes.length);
    for (const [unit, name, year, gender, age, names] of web["VĐV"].slice(1)) {
      const athlete = byName(athletes, name);
      assert.deepEqual([teams.find((x) => x.id === athlete.teamId).ten, athlete.namSinh, athlete.nhomTuoi], [unit, year, age]);
      const registered = athlete.eventIds.map((id) => events.find((e) => e.id === id));
      assert.deepEqual(registered.map((e) => e.tenNgan).sort(), names ? names.split("; ").sort() : [], name);
      assert.ok(registered.every((e) => [gender === "Nam" ? "nam" : "nu", "hon_hop"].includes(e.gioiTinh)));
    }
    assert.deepEqual(staff.map((s) => s.vaiTro).sort(), ["huan_luyen_vien", "truong_doan", "truong_doan"]);
    // Nội dung trùng tên ở nhóm 3 và nhóm hỗn hợp: VĐV nhóm 3 vào nội dung của nhóm 3.
    const { eventIds } = byName(athletes, "Phạm Gia Hân");
    assert.ok(events.some((e) => e.ten === "Võ nhạc số 3" && e.nhomTuoi === 3 && eventIds.includes(e.id)));
    assert.deepEqual(done.doiHinh, ["CLB Vovinam Quận 1: Võ nhạc số 3, Nhóm tuổi hỗn hợp có 4 người, cần 5 người."]);

    const imported = await snapshot();
    for (const updateExisting of [false, true]) {
      const again = await importAll(WEB_FILE, { updateExisting });
      assert.ok([...again.dongNoiDung, ...again.dongVdv].every((r) => r.trangThai === "da_co" && r.ghiChu === ""));
      assert.deepEqual([again.coTheCapNhat, again.vdvCapNhat, again.noiDungCapNhat, again.vdvNgoaiTep], [0, 0, 0, []]);
      assert.deepEqual(await snapshot(), imported, "Nhập lại tệp cũ không được đổi gì");
    }
    // Tệp chỉ có nội dung thi vẫn nhập được ở cùng chỗ, không báo thiếu đơn vị hay VĐV.
    const only = await importAll({ "Nội dung": web["Nội dung"] });
    assert.deepEqual([only.noiDungMoi, only.dongNoiDung.length, only.donViNgoaiTep, only.vdvNgoaiTep], [0, 17, [], []]);
    assert.deepEqual(await snapshot(), imported);
  });

  await t.test("Tệp của bản web trước: nhận đúng nội dung, tệp mới trả lại tên đầy đủ", async () => {
    const wanted = await snapshot();
    // So theo tên người và tên nội dung vì mỗi lần nhập có mã mới.
    const view = ({ events, athletes }) => athletes.map((a) => [a.hoTen,
      a.eventIds.map((id) => events.find((e) => e.id === id)).map((e) => `${e.nhomTuoi} ${e.tenDayDu}`).sort()]).sort();
    await reset();
    // Bản cũ còn cho đặt khoảng số người, giờ các dòng đó phải ghi một số.
    const before = sheetsOf(OLD_WEB_FILE);
    const ranges = before["Nội dung"].slice(1).filter((r) => r[6] !== r[7]);
    assert.equal(ranges.length, 2);
    const refused = await importAll(before, { preview: true });
    assert.equal(refused.dongNoiDung.filter((r) => /một số cố định/.test(r.ghiChu)).length, 2);
    for (const r of ranges) r[7] = r[6];
    const old = await importAll(before);
    assert.ok([...old.dongNoiDung, ...old.dongVdv].every((r) => r.trangThai === "moi"), JSON.stringify(old));
    const names = (await get("events")).filter((e) => e.nhomTuoi === 2 && e.loai === "quyen").map((e) => e.ten);
    assert.deepEqual(names, ["Long hổ quyền", "Đơn luyện Thập tự quyền Nam", "Đồng đội Thập tự quyền Nam", "Song luyện kiếm"]);
    const renamed = await importAll(WEB_FILE, { updateExisting: true });
    assert.deepEqual([renamed.noiDungMoi, renamed.vdv, renamed.vdvCapNhat], [0, 0, 0]);
    assert.deepEqual(view(await snapshot()), view(wanted));
  });

  await t.test("Web có thay đổi: chỉ sửa khi được chọn", async () => {
    const before = await snapshot();
    const file = sheetsOf(WEB_FILE);
    const row = (sheet, column, value) => file[sheet].find((r) => r[column] === value);
    Object.assign(row("Nội dung", 1, "Song luyện kiếm Nam"), { 6: 3, 7: 3, 8: 0 }); // thêm người, bỏ giới hạn thời gian
    row("VĐV", 1, "Hồ Tấn Phát")[5] = "Đối kháng trên 39kg; Đơn luyện Thập tự quyền Nam";
    row("VĐV", 1, "Bùi Ngọc Mai")[5] = ""; // ô trống không phải lệnh hủy đăng ký
    row("VĐV", 1, "Vũ Đức Anh")[4] = 2; // hạng cân cũ không có ở nhóm 2
    Object.assign(row("VĐV", 1, "Lê Quốc Dũng"), { 4: 1, 5: "Đối kháng 33kg" }); // đổi nhóm tuổi cùng nội dung
    Object.assign(row("VĐV", 1, "Nguyễn Hoàng Minh Khang"), { 4: 1, 5: "Đơn luyện Thập tự quyền Nam" }); // sang nội dung cùng tên của nhóm 1
    Object.assign(row("VĐV", 1, "Ngô Thanh Trúc"), { 4: 3, 5: "" }); // chỉ đổi nhóm tuổi
    row("VĐV", 1, "O'Neil Trần")[5] = "Bài không có";
    file["VĐV"] = file["VĐV"].filter((r) => r[1] !== "Lý Chưa Chọn");
    file["VĐV"].push(["Đơn vị lạ", "Người Lạ", 2012, "Nam", 2, ""], ["Võ đường Sao Mai & Bạn", "Tạ Mới Vào", 2015, "Nam", 1, "Đơn luyện Thập tự quyền Nam"]);
    // Hai dòng cùng tên đơn vị: không biết VĐV thuộc dòng nào nên không nhập gì cả.
    const twice = { ...file, "Đơn vị": [...file["Đơn vị"], ["võ đường  sao mai & bạn"]] };
    assert.match(await importAll(twice, { expected: 400 }), /dòng 5 trùng tên với dòng \d/);
    assert.deepEqual(await snapshot(), before);

    const kept = await importAll(file);
    const status = (result) => Object.fromEntries(result.dongVdv.filter((r) => r.trangThai !== "da_co" || r.ghiChu)
      .map((r) => [r.hoTen, `${r.trangThai}: ${r.ghiChu}`]));
    const errors = {
      "Vũ Đức Anh": 'loi: Nội dung "Đối kháng dưới 30kg (trên 27kg)" không có cho Nam nhóm tuổi 2.',
      "O'Neil Trần": 'loi: Không có nội dung "Bài không có".',
      "Người Lạ": "loi: Đơn vị không có trong sheet Đơn vị.",
    };
    const changes = {
      "Hồ Tấn Phát": "Thêm Đơn luyện Thập tự quyền Nam, Đối kháng trên 39kg. Bỏ Đối kháng 33kg.",
      "Lê Quốc Dũng": "Nhóm tuổi 2 → 1. Thêm Đối kháng 33kg. Bỏ Đồng đội Thập tự quyền Nam, "
        + "Song luyện kiếm Nam, Đối kháng dưới 42kg, Võ nhạc số 3.",
      "Nguyễn Hoàng Minh Khang": "Nhóm tuổi 2 → 1. Bỏ Đồng đội Thập tự quyền Nam, Đối kháng 45kg, Võ nhạc số 3.",
      "Ngô Thanh Trúc": "Nhóm tuổi 4 → 3. Bỏ Đối kháng trên 60kg.",
    };
    const noted = (prefix) => Object.fromEntries(Object.entries(changes).map(([name, text]) => [name, prefix + text]));
    assert.deepEqual(status(kept), { ...errors, ...noted("da_co: Chưa cập nhật: "), "Tạ Mới Vào": "moi: " });
    assert.equal(kept.coTheCapNhat, 5); // bốn VĐV và một nội dung
    assert.deepEqual(kept.vdvNgoaiTep, ['Trường THCS "Lê Lợi": Lý Chưa Chọn, 2006']);
    const after = await snapshot();
    assert.deepEqual({ ...after, athletes: after.athletes.filter((a) => a.hoTen !== "Tạ Mới Vào"), teams: before.teams }, before);

    const updated = await importAll(file, { updateExisting: true });
    assert.deepEqual(status(updated), { ...errors, ...noted("cap_nhat: ") });
    assert.deepEqual([updated.vdvCapNhat, updated.noiDungCapNhat, updated.coTheCapNhat], [4, 1, 0]);
    const { events, athletes } = await snapshot();
    const names = (name) => byName(athletes, name).eventIds.map((id) => events.find((e) => e.id === id).tenNgan).sort();
    assert.deepEqual(names("Hồ Tấn Phát"), ["Đơn luyện Thập tự quyền Nam", "Đối kháng trên 39kg"].sort());
    assert.deepEqual(names("Bùi Ngọc Mai"), ["Đơn luyện Thập tự quyền Nữ"]);
    assert.deepEqual([byName(athletes, "Lê Quốc Dũng").nhomTuoi, names("Lê Quốc Dũng")], [1, ["Đối kháng 33kg"]]);
    assert.deepEqual([byName(athletes, "Ngô Thanh Trúc").nhomTuoi, names("Ngô Thanh Trúc")], [3, ["Đa luyện tay không Nữ"]]);
    const moved = byName(athletes, "Nguyễn Hoàng Minh Khang").eventIds.map((id) => events.find((e) => e.id === id));
    assert.deepEqual(moved.map((e) => [e.tenNgan, e.nhomTuoi]), [["Đơn luyện Thập tự quyền Nam", 1]]);

    file["Đơn vị"] = file["Đơn vị"].filter((r) => r[0] !== 'Trường THCS "Lê Lợi"');
    assert.deepEqual((await importAll(file, { preview: true })).donViNgoaiTep, ['Trường THCS "Lê Lợi"']);
    const { soNguoiToiDa, thoiGianBaiGiay } = events.find((e) => e.ten === "Song luyện kiếm Nam");
    assert.deepEqual([soNguoiToiDa, thoiGianBaiGiay ?? null], [3, null]);
  });

  await t.test("VĐV ghi hai hạng cân đối kháng thì không nhập", async () => {
    await reset();
    const file = (names) => ({
      "Nội dung": [EVENT_HEADER, ["Đối kháng", "", "", "Nam", 2, "45kg"], ["Đối kháng", "", "", "Nam", 2, "48kg"], ["Quyền", "Bài A", "", "Nam", 2]],
      "VĐV": [ATHLETE_HEADER, ["CLB A", "Hai Hạng", 2012, "Nam", 2, names], ["CLB A", "Một Hạng", 2012, "Nam", 2, "Đối kháng 45kg; Bài A"]],
    });
    const wrong = await importAll(file("Đối kháng 48kg; Đối kháng 45kg; Bài A"));
    assert.deepEqual(wrong.dongVdv.map((r) => r.trangThai), ["loi", "moi"]);
    assert.equal(wrong.dongVdv[0].ghiChu, "Mỗi VĐV chỉ được thi 1 nội dung đối kháng, đang có Đối kháng 45kg, Đối kháng 48kg.");
    assert.equal((await importAll(file("Đối kháng 48kg"))).vdv, 1);
    // Đổi hạng cân trong tệp là thay hạng cân cũ, không phải thêm.
    const moved = await importAll(file("Đối kháng 45kg"), { updateExisting: true });
    assert.equal(moved.dongVdv[0].ghiChu, "Thêm Đối kháng 45kg. Bỏ Đối kháng 48kg.");
    assert.equal((await get("dashboard/athletes")).find((a) => a.hoTen === "Hai Hạng").eventIds.length, 1);
  });

  await t.test("Tệp chỉ có đơn vị hoặc chỉ có cán bộ đoàn", async () => {
    await reset();
    const counts = (r) => [r.donVi, r.donViMoi, r.canBo, r.canBoCapNhat, r.coTheCapNhat, r.canhBao.length];
    assert.deepEqual(counts(await importAll({ "Đơn vị": [["Tên đơn vị"], ["Đội A"]] })), [1, 1, 0, 0, 0, 0]);
    const file = (photo) => ({ "Trưởng đoàn - HLV": [["Đơn vị", "Họ tên", "Vai trò", "Link ảnh"],
      ["đội a", "Thầy A", "Trưởng đoàn", photos.url(photo)], ["Đội B", "Cô B", "HLV"], ["Đội C", "Cô C", "Bác sĩ"]] });
    const done = await importAll(file("thay-a"));
    assert.deepEqual(counts(done), [2, 1, 2, 0, 0, 1]);
    assert.match(done.canhBao[0], /dòng 4: vai trò "Bác sĩ" của Cô C không hợp lệ/);
    const { teams, staff } = await snapshot();
    assert.deepEqual(teams.map((team) => team.ten).sort(), ["Đội A", "Đội B"], "Không tạo đơn vị vì một dòng lỗi");
    assert.ok(byName(staff, "Thầy A").anhDaiDien);

    // Nhập lại không sinh bản trùng. Ảnh mới chỉ thay khi được chọn.
    assert.deepEqual(counts(await importAll(file("thay-a"), { updateExisting: true })), [2, 0, 0, 0, 0, 1]);
    assert.deepEqual(counts(await importAll(file("thay-a-moi"))), [2, 0, 0, 0, 1, 1]);
    assert.deepEqual((await snapshot()).staff, staff);
    assert.deepEqual(counts(await importAll(file("thay-a-moi"), { updateExisting: true })), [2, 0, 0, 1, 0, 1]);
    const after = (await snapshot()).staff;
    assert.equal(after.length, 2);
    assert.notEqual(byName(after, "Thầy A").anhDaiDien, byName(staff, "Thầy A").anhDaiDien);
  });

  await t.test("Ảnh: chỉ tải ảnh cần, nhận ra ảnh đổi và lấy nốt ảnh còn thiếu", async () => {
    await reset();
    photos.hits = 0;
    const people = Array.from({ length: 24 }, (_, i) => `Người ${String(i + 1).padStart(2, "0")}`);
    const file = (version = () => 1) => ({
      "Nội dung": [EVENT_HEADER, ["Quyền", "Bài A", "", "Nam", 2]],
      "Đơn vị": [["Tên đơn vị", "Logo"], ["Đội A", photos.url("logo", version("logo"))]],
      "VĐV": [ATHLETE_HEADER, ...people.map((name, i) => ["Đội A", name, 2012, "Nam", 2, "Bài A", photos.url("anh-" + i, version(name))]),
        ["Đội A", "Dòng lỗi", 2012, "Nam", 2, "Bài B", photos.url("thua")]],
      "Trưởng đoàn - HLV": [["Đơn vị", "Họ tên", "Vai trò", "Link ảnh"], ["Đội A", "Huấn luyện", "HLV", photos.url("hlv", version("hlv"))]],
    });
    const images = (r) => [r.logoDonVi, r.anhCanBo, r.anhVdv, r.canhBaoAnh.length];
    const files = () => ["athletes", "teams", "can-bo-doan"].flatMap((folder) => {
      const dir = join(dirname(app.dbPath), "wwwroot", "uploads", folder);
      return existsSync(dir) ? readdirSync(dir) : [];
    }).length;

    assert.deepEqual(images(await importAll(file(), { preview: true })), [1, 1, 24, 0]);
    assert.equal(photos.hits, 0, "Xem trước không được tải ảnh");

    // Mất mạng: vẫn nhập được người, chỉ báo thiếu ảnh và không thử hết từng ảnh.
    photos.mode = "down";
    const offline = await importAll(file());
    assert.deepEqual([offline.vdv, ...images(offline)], [24, 0, 0, 0, 26]);
    assert.ok(photos.hits < 26, "Phải bỏ qua các ảnh còn lại, đã thử " + photos.hits);
    assert.equal(files(), 0);

    photos.mode = "ok";
    photos.hits = 0;
    const online = await importAll(file());
    assert.deepEqual([online.vdvCapNhat, ...images(online)], [24, 1, 1, 24, 0]);
    assert.equal(photos.hits, 26, "Không tải ảnh của dòng lỗi");
    assert.ok(photos.mostBusy > 1 && photos.mostBusy <= 6, "Số ảnh tải cùng lúc: " + photos.mostBusy);
    assert.equal(files(), 26);
    const first = byName(await get("dashboard/athletes"), people[0]).anhDaiDien;
    assert.deepEqual(Buffer.from(await (await fetch(app.origin + first)).arrayBuffer()), PNG);

    photos.hits = 0;
    const same = await importAll(file(), { updateExisting: true });
    assert.deepEqual([same.vdvCapNhat, same.canBoCapNhat, ...images(same), photos.hits], [0, 0, 0, 0, 0, 0, 0]);

    // Web đổi ảnh thì địa chỉ đổi theo, dù tên tệp có thể vẫn như cũ.
    const newer = file((name) => ([people[0], "logo", "hlv"].includes(name) ? 2 : 1));
    const flagged = await importAll(newer);
    assert.deepEqual([flagged.coTheCapNhat, ...images(flagged), photos.hits], [3, 0, 0, 0, 0, 0]);
    assert.equal(flagged.dongVdv[0].ghiChu, "Chưa cập nhật: Đổi ảnh.");
    const swapped = await importAll(newer, { updateExisting: true });
    assert.deepEqual([swapped.vdvCapNhat, ...images(swapped), photos.hits], [1, 1, 1, 1, 0, 3]);
    assert.equal(swapped.dongVdv[0].ghiChu, "Đổi ảnh.");
    assert.equal(files(), 26, "Ảnh cũ phải được dọn");

    // Ảnh không tải được thì giữ ảnh đang có.
    const missing = file();
    missing["VĐV"][1][6] = photos.url("mat");
    const failed = await importAll(missing, { updateExisting: true });
    assert.match(failed.canhBaoAnh[0], /dòng 2: không tải được ảnh VĐV Người 01/);
    assert.notEqual(byName(await get("dashboard/athletes"), people[0]).anhDaiDien, null);
  });

  await t.test("Nội dung đã bốc thăm thì không đổi danh sách", async () => {
    await reset();
    await importAll(WEB_FILE);
    const { events, athletes } = await snapshot();
    const fight = events.find((e) => e.tenDayDu === "Đối kháng Nam - 33kg");
    const turn = events.find((e) => e.tenDayDu === "Song luyện kiếm Nam");
    await api("PUT", "matches/by-event/" + fight.id,
      [{ id: randomUUID(), athleteRedId: byName(athletes, "Hồ Tấn Phát").id, vong: "Chung kết" }]);
    await api("PUT", "performance-orders/by-event/" + turn.id,
      [{ eventId: turn.id, athleteId: null, teamId: byName(athletes, "Trần Văn Bình").teamId, thuTu: 1 }]);
    const drawn = await snapshot();

    const file = sheetsOf(WEB_FILE);
    const cells = (sheet, column, value) => file[sheet].find((r) => r[column] === value);
    Object.assign(cells("Nội dung", 1, "Song luyện kiếm Nam"), { 6: 4, 7: 4 });
    cells("VĐV", 1, "Hồ Tấn Phát")[5] = "Đơn luyện Thập tự quyền Nam";
    file["VĐV"].push(["Võ đường Sao Mai & Bạn", "Đến Muộn", 2015, "Nam", 1, "Đối kháng 33kg"]);
    const result = await importAll(file, { updateExisting: true });
    const note = (name) => byName(result.dongVdv, name).ghiChu;
    assert.match(note("Hồ Tấn Phát"), /^Đã bốc thăm Đối kháng 33kg nên không đổi được danh sách/);
    assert.match(note("Đến Muộn"), /^Đã bốc thăm Đối kháng 33kg/);
    assert.match(result.dongNoiDung.find((r) => r.ten === "Song luyện kiếm Nam").ghiChu, /Đã bốc thăm nên không sửa/);
    assert.deepEqual(await snapshot(), drawn);
  });

  await t.test("Đọc được dữ liệu và tệp giải của bản cũ", async () => {
    // Bản cũ lưu tên gộp, chưa có bốn cột mới và chưa có số người mỗi đội.
    const before = await snapshot();
    const expected = { ...before, events: before.events.map((e) => ({ ...e, soNguoiToiThieu: null, soNguoiToiDa: null })) };
    const added = ["KieuHangCan", "CanTu", "SoNguoiToiThieu", "SoNguoiToiDa"];
    await app.restart(() => app.sql([
      ...before.events.map((e) => `UPDATE "Events" SET "Ten" = '${e.tenDayDu.replaceAll("'", "''")}' WHERE "Id" = CHAR_TO_UUID('${e.id}');`),
      "COMMIT;", ...added.map((column) => `ALTER TABLE "Events" DROP "${column}";`),
      "UPDATE VOVINAM_SCHEMA SET VERSION_NO = 1;"].join("\n")));
    await login();
    assert.deepEqual(await snapshot(), expected, "Nâng cấp không được làm mất hay đổi nội dung nào");
    const copies = readdirSync(join(dirname(app.dbPath), "backups"));
    assert.ok(copies.some((name) => name.startsWith("truoc-nang-cap-v1-")), copies.join());

    // Bản 3 cắt tên quyền còn tên bài. Nâng cấp phải ghi lại tên mà bản đó hiển thị.
    const quyen = expected.events.filter((e) => e.loai === "quyen");
    const bare = (ten) => ten.replace(/^(Đơn luyện|Đồng đội) /, "").replace(/(?<!Việt) (Nam|Nữ)$/, "");
    const shown = (list) => list.map((e) => /^Võ nhạc/.test(e.ten) ? { ...e, ten: "Đồng đội " + e.ten } : e).map((e) => e.ten);
    await app.restart(() => app.sql([
      ...quyen.map((e) => `UPDATE "Events" SET "Ten" = '${bare(e.ten)}' WHERE "Id" = CHAR_TO_UUID('${e.id}');`),
      "UPDATE VOVINAM_SCHEMA SET VERSION_NO = 3;"].join("\n")));
    await login();
    assert.deepEqual((await get("events")).filter((e) => e.loai === "quyen").map((e) => e.ten), shown(quyen));

    const archive = await get("admin/du-lieu");
    archive.phienBan = 2;
    for (const row of archive.duLieu.noiDung) row.ten = bare(row.ten);
    await reset();
    await api("POST", "admin/du-lieu", archive, 204);
    assert.deepEqual((await get("events")).filter((e) => e.loai === "quyen").map((e) => e.ten), shown(quyen));
    archive.phienBan = 1;
    delete archive.soAnh;
    for (const row of archive.duLieu.noiDung) {
      row.ten = before.events.find((e) => e.id === row.id).tenDayDu;
      for (const column of added) delete row[column[0].toLowerCase() + column.slice(1)];
    }
    await reset();
    await api("POST", "admin/du-lieu", archive, 204);
    assert.deepEqual(await snapshot(), expected);
  });
});

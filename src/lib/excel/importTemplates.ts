// Tệp mẫu có đúng sheet và cột như tệp tải ở trang quản trị web.
const SHEETS = {
  "Nội dung": {
    widths: [12, 30, 14, 12, 12, 26, 20, 18, 22],
    rows: [
      [
        "Loại", "Tên nội dung", "Hình thức thi", "Giới tính", "Nhóm tuổi", "Hạng cân",
        "Số người tối thiểu", "Số người tối đa", "Thời gian tham chiếu",
      ],
      ["Đối kháng", "", "Cá nhân", "Nam", 2, "45kg"],
      ["Đối kháng", "", "Cá nhân", "Nam", 2, "dưới 42kg (trên 39kg)"],
      ["Đối kháng", "", "Cá nhân", "Nữ", 2, "trên 54kg"],
      ["Quyền", "Đơn luyện Long hổ quyền Nữ", "Cá nhân", "Nữ", 2],
      ["Quyền", "Đồng đội Thập tự quyền Nam", "Đồng đội", "Nam", 2, "", 4, 4, 120],
      ["Quyền", "Võ nhạc số 1", "Đồng đội", "Hỗn hợp", "Hỗn hợp", "", 8, 8],
    ],
  },
  "Đơn vị": {
    widths: [30, 40],
    rows: [["Tên đơn vị", "Logo"], ["Bình Dương"]],
  },
  "VĐV": {
    widths: [30, 28, 12, 12, 12, 60, 40],
    rows: [
      ["Đơn vị", "Họ tên", "Năm sinh", "Giới tính", "Nhóm tuổi", "Nội dung", "Link ảnh"],
      ["Bình Dương", "Nguyễn Văn A", 2012, "Nam", 2, "Đối kháng 45kg; Đồng đội Thập tự quyền Nam"],
    ],
  },
  "Trưởng đoàn - HLV": {
    widths: [30, 28, 16, 40],
    rows: [["Đơn vị", "Họ tên", "Vai trò", "Link ảnh"], ["Bình Dương", "Trần Văn B", "HLV"]],
  },
};

export async function downloadRegistrationTemplate() {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const [sheet, { widths, rows }] of Object.entries(SHEETS)) {
    const content = XLSX.utils.aoa_to_sheet(rows);
    content["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, content, sheet);
  }
  XLSX.writeFile(book, "mau-dang-ky.xlsx");
}

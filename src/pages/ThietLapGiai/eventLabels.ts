import type { CompetitionEvent } from "../../types";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";

export function gioiTinhLabel(gioiTinh: CompetitionEvent["gioiTinh"]): string {
  return gioiTinh === "nam" ? "Nam" : gioiTinh === "nu" ? "Nữ" : "Hỗn hợp";
}

// Tên nội dung thường theo khuôn "Đối kháng <giới tính> - [Dưới/Trên]
// <hạng cân>kg" — đúng những gì thẻ ĐÃ hiện sẵn (badge giới tính ở nhóm
// cha, số cân to ở đầu thẻ có sẵn "Dưới/Trên" từ loaiHangCan) — hiện lại
// y hệt thành dòng phụ bên dưới là lặp vô ích. Chỉ giữ lại phần chữ CÒN
// THỪA sau khi bỏ 2 phần đó (VD ai đó có ghi thêm ghi chú riêng ngoài
// khuôn chuẩn); không còn gì thì ẩn hẳn dòng phụ.
export function tenConLai(
  ten: string,
  gioiTinh: CompetitionEvent["gioiTinh"],
  hangCan: number | null | undefined,
  loaiHangCan: CompetitionEvent["loaiHangCan"],
): string {
  const nhan = gioiTinhLabel(gioiTinh);
  let con = ten.replace(new RegExp(`^\\s*đối\\s*kháng\\s*${nhan}\\s*[-–—:]?\\s*`, "i"), "");
  if (hangCan) {
    const tienTo =
      loaiHangCan === "duoi" ? "dưới\\s*" : loaiHangCan === "tren" ? "trên\\s*" : "";
    con = con.replace(new RegExp(`^\\s*[-–—:]?\\s*${tienTo}${hangCan}\\s*kg\\s*$`, "i"), "");
  }
  return con.trim();
}

export function hinhThucLabel(hinhThuc: CompetitionEvent["hinhThucThi"]): string {
  return hinhThuc === "doi" ? "Đội" : "Cá nhân";
}

export function groupByNhomTuoi(events: CompetitionEvent[]) {
  return Array.from(new Set(events.map((ev) => ev.nhomTuoi)))
    .sort(compareNhomTuoi)
    .map((nhomTuoi) => ({
      nhomTuoi,
      events: events.filter((ev) => ev.nhomTuoi === nhomTuoi),
    }));
}

import type { CompetitionEvent } from "../../types";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";

export function gioiTinhLabel(gioiTinh: CompetitionEvent["gioiTinh"]): string {
  return gioiTinh === "nam" ? "Nam" : gioiTinh === "nu" ? "Nữ" : "Hỗn hợp";
}

// "Dưới" và "Trên" chỉ nằm trong tên nội dung, VD "Đối kháng Nam - dưới 30kg (trên 27kg)".
// Tách tên thành nhãn hạng cân, phần chữ còn lại và thứ tự khi cùng số cân.
export function moTaHangCan({
  ten,
  gioiTinh,
  hangCan,
}: Pick<CompetitionEvent, "ten" | "gioiTinh" | "hangCan">) {
  let phu = ten
    .normalize("NFC")
    .replace(
      new RegExp(`^\\s*đối\\s*kháng\\s*${gioiTinhLabel(gioiTinh)}\\s*[-–—:]?\\s*`, "iu"),
      "",
    );
  let mo = "";
  if (hangCan) {
    // Không lấy số nằm trong khoảng cân như "51-54 kg".
    const mau = new RegExp(`(?<![\\d.,]|\\d\\s*[-–—]\\s*)(?:(dưới|trên)\\s*)?${hangCan}\\s*kg`, "iu");
    mo = mau.exec(phu)?.[1]?.toLowerCase() ?? "";
    phu = phu.replace(mau, "");
  }
  phu = phu.trim().replace(/^\(([^()]*)\)$/, "$1");
  const tienTo = mo === "dưới" ? "Dưới " : mo === "trên" ? "Trên " : "";
  return {
    nhan: hangCan ? `${tienTo}${hangCan} kg` : "Chưa đặt hạng cân",
    phu,
    thuTu: mo === "dưới" ? -1 : mo === "trên" ? 1 : 0,
  };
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

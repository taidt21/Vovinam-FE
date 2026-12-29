import type { CompetitionEvent } from "../../types";

export function gioiTinhLabel(gioiTinh: CompetitionEvent["gioiTinh"]): string {
  return gioiTinh === "nam" ? "Nam" : gioiTinh === "nu" ? "Nữ" : "Hỗn hợp";
}

// "45kg", "trên 45kg", "dưới 42kg (trên 39kg)".
export function hangCanLabel({
  kieuHangCan,
  hangCan,
  canTu,
}: Pick<CompetitionEvent, "kieuHangCan" | "hangCan" | "canTu">): string {
  if (!hangCan) return "";
  const kieu = { dung: "", duoi: "dưới ", tren: "trên " }[kieuHangCan];
  return `${kieu}${hangCan}kg` + (canTu ? ` (trên ${canTu}kg)` : "");
}

// "5 người", "4–6 người", trống khi chưa đặt.
export function soNguoiLabel({
  soNguoiToiThieu: it,
  soNguoiToiDa: nhieu,
}: Pick<CompetitionEvent, "soNguoiToiThieu" | "soNguoiToiDa">): string {
  if (it && nhieu) return it === nhieu ? `${it} người` : `${it}–${nhieu} người`;
  return it ? `ít nhất ${it} người` : nhieu ? `tối đa ${nhieu} người` : "";
}

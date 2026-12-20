import type { CompetitionEvent } from "../../types";

export function gioiTinhLabel(gioiTinh: CompetitionEvent["gioiTinh"]): string {
  return gioiTinh === "nam" ? "Nam" : gioiTinh === "nu" ? "Nữ" : "Hỗn hợp";
}

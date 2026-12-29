import type { CompetitionEvent } from "../../types";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";

// Nhãn chính, phần phụ và thứ tự khi cùng số cân, VD "Dưới 42 kg" và "trên 39 kg".
export function moTaHangCan({
  kieuHangCan,
  hangCan,
  canTu,
}: Pick<CompetitionEvent, "kieuHangCan" | "hangCan" | "canTu">) {
  const { tienTo, thuTu } = {
    duoi: { tienTo: "Dưới ", thuTu: -1 },
    dung: { tienTo: "", thuTu: 0 },
    tren: { tienTo: "Trên ", thuTu: 1 },
  }[kieuHangCan];
  return {
    nhan: hangCan ? `${tienTo}${hangCan} kg` : "Chưa đặt hạng cân",
    phu: canTu ? `trên ${canTu} kg` : "",
    thuTu,
  };
}

export function hinhThucLabel(hinhThuc: CompetitionEvent["hinhThucThi"]): string {
  return hinhThuc === "doi" ? "Đồng đội" : "Cá nhân";
}

export function groupByNhomTuoi(events: CompetitionEvent[]) {
  return Array.from(new Set(events.map((ev) => ev.nhomTuoi)))
    .sort(compareNhomTuoi)
    .map((nhomTuoi) => ({
      nhomTuoi,
      events: events.filter((ev) => ev.nhomTuoi === nhomTuoi),
    }));
}

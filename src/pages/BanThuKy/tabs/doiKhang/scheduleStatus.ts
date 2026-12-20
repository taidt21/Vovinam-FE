import type { LiveMatchState } from "../../../../types";
import type { NumberedMatch } from "../../../../lib/domain/bracket";

export type ScheduleFilter =
  "tat_ca" | "san_sang" | "dang_thi" | "da_xong" | "cho_xac_dinh";

export function nhanVong(vong: string): string {
  return vong === "Vòng 32" || vong === "Vòng 16" ? "Vòng loại" : vong;
}

export function scheduleStatus(
  liveStatesByCourtId: Record<string, LiveMatchState | null>,
  currentCourtId: string,
) {
  const currentCourtLive = liveStatesByCourtId[currentCourtId];
  const trueCourtBusy =
    currentCourtLive?.trangThai === "dang_thi" ||
    currentCourtLive?.trangThai === "nghi_giua_hiep" ||
    currentCourtLive?.trangThai === "tam_dung";
  const courtHasPendingStart = currentCourtLive?.trangThai === "cho_bat_dau";

  const rowStatus = (item: NumberedMatch): Exclude<ScheduleFilter, "tat_ca"> => {
    const { match } = item;
    const readyToPlay = !!match.athleteRedId && !!match.athleteBlueId;
    const live = match.courtId ? liveStatesByCourtId[match.courtId] : null;
    const isLive =
      live?.trangThai === "dang_thi" ||
      live?.trangThai === "nghi_giua_hiep" ||
      live?.trangThai === "tam_dung" ||
      live?.trangThai === "cho_bat_dau";
    if (match.trangThai === "da_hoan_thanh") return "da_xong";
    if (isLive || match.trangThai === "dang_thi") return "dang_thi";
    if (readyToPlay) return "san_sang";
    return "cho_xac_dinh";
  };

  return { rowStatus, trueCourtBusy, courtHasPendingStart };
}

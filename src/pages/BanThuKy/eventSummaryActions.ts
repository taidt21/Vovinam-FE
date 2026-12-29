/** @format */

import type { LiveMatchState, LyDoKetThuc, Match } from "../../types";
import { fetchStandings } from "../../lib/api/standingsApi";
import {
  clearEventSummary,
  publishEventSummary,
} from "../../lib/realtime/eventSummaryStore";
import type { QuyenItem } from "./types";
import type { CompetitionData } from "./hooks/useCompetitionData";
import type { CombatSchedule } from "./hooks/useCombatSchedule";

export function createEventSummaryActions(
  data: CompetitionData,
  currentCourtId: string,
  finishMatch: CombatSchedule["finishMatch"],
  quyenNumbered: QuyenItem[],
) {
  const { teamNames, athleteName, athleteTeam, eventOf } = data;

  const publishDoiKhangSummary = async (
    match: Match,
    eventId: string,
    lyDo: LyDoKetThuc,
    thang: "do" | "xanh",
    live: LiveMatchState,
  ) => {
    const finished = await finishMatch(match, eventId, lyDo, thang, live);
    if (!finished) return;

    const event = eventOf(eventId);
    try {
      const medals = (await fetchStandings(eventId)).doiKhang[eventId];
      if (!event || !medals) {
        window.alert("Chưa đủ dữ liệu để tổng kết nội dung đối kháng này.");
        return;
      }
      await publishEventSummary({
        courtId: currentCourtId,
        eventId,
        eventTen: event.tenDayDu,
        loai: "doi_khang",
        items: [
          {
            hang: 1,
            label: athleteName(medals.vang) ?? "—",
            sub: athleteTeam(medals.vang),
          },
          {
            hang: 2,
            label: athleteName(medals.bac) ?? "—",
            sub: athleteTeam(medals.bac),
          },
          ...medals.dong.map((id) => ({
            hang: 3 as const,
            label: athleteName(id) ?? "—",
            sub: athleteTeam(id),
          })),
        ],
        capNhatLuc: Date.now(),
      });
    } catch {
      window.alert(
        "Đã lưu kết quả nhưng không thể hiển thị tổng kết — kiểm tra kết nối realtime.",
      );
    }
  };

  const publishQuyenSummary = async (marked: {
    eventId: string;
    athleteId: string | null;
    teamId: string | null;
    lyDo: string;
  }) => {
    const event = eventOf(marked.eventId);
    if (!event) throw new Error("Không tìm thấy nội dung Quyền.");

    const eventItems = quyenNumbered.filter(
      (item) => item.event.id === marked.eventId,
    );
    const standings = await fetchStandings(marked.eventId);
    const result = standings.quyen[marked.eventId];
    if (!result) throw new Error("Không tìm thấy kết quả Quyền.");
    const { hoanThanh, choPhanHang, ranking } = result;

    if (choPhanHang) {
      window.alert(
        "Đã lưu lượt thi. Hãy phân hạng ở Kết quả → Quyền rồi bấm xem tổng kết lại. Có thể chọn Xong nếu muốn chuyển lượt ngay.",
      );
      return false;
    }
    if (!hoanThanh) {
      throw new Error("Nội dung Quyền chưa đủ dữ liệu để tổng kết.");
    }

    await publishEventSummary({
      courtId: currentCourtId,
      eventId: marked.eventId,
      eventTen: event.tenDayDu,
      loai: "quyen",
      items: ranking
        .filter((r) => r.huyChuong !== null)
        .map((r) => {
          const item = eventItems.find(
            (x) => x.athleteId === r.athleteId && x.teamId === r.teamId,
          );
          return {
            hang: r.huyChuong as 1 | 2 | 3,
            label: r.athleteId ? (athleteName(r.athleteId) ?? "—") : undefined,
            members: r.teamId
              ? (
                  standings.orders.find((o) => o.teamId === r.teamId)?.roster ??
                  item?.thanhVien ??
                  []
                ).map((x) => x.hoTen)
              : undefined,
            sub: r.athleteId
              ? athleteTeam(r.athleteId)
              : (teamNames.get(r.teamId ?? "") ?? "—"),
            diem: r.diem,
          };
        }),
      capNhatLuc: Date.now(),
    });
    return true;
  };

  const closeEventSummary = async () => {
    if (!currentCourtId) return;
    try {
      await clearEventSummary(currentCourtId);
    } catch {
      window.alert("Không thể đóng tổng kết trên màn hình công khai.");
    }
  };

  return {
    publishDoiKhangSummary,
    publishQuyenSummary,
    closeEventSummary,
  };
}

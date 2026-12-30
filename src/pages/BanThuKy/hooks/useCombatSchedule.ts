/** @format */

import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveMatchState, LyDoKetThuc, Match } from "../../../types";
import { numberDoiKhangMatches } from "../../../lib/domain/bracket";
import {
  confirmMatchResult,
  reviseMatchResult,
  type MatchRevision,
} from "../../../lib/api/matchesApi";
import { hubMessage, switchCourtMatch } from "../../../lib/realtime/liveMatchStore";
import { getQuyenSnapshot } from "../../../lib/realtime/liveQuyenStore";
import { isReady } from "../../../lib/realtime/matchHubConnection";
import { nextCourtMatch, type TabId } from "../helpers";
import type { CompetitionData } from "./useCompetitionData";
import type { ActiveCourt } from "./useActiveCourt";

export function useCombatSchedule(
  data: CompetitionData,
  court: ActiveCourt,
  tab: TabId,
  setTab: (tab: TabId) => void,
) {
  const {
    events,
    eventOf,
    catalogCurrent,
    brackets,
    bracketsByEvent,
    setBracketsByEvent,
    refreshMatches,
  } = data;
  const {
    courts,
    currentCourtId,
    selectedCourt,
    dangNghiDoiKhang,
    courtReady,
    failedAutoOpen,
  } = court;

  const [lastFinishedMatchNumber, setLastFinishedMatchNumber] = useState<
    number | null
  >(null);
  const finishingMatches = useRef(new Set<string>());
  const [isFinishing, setIsFinishing] = useState(false);
  const switchingCourt = useRef(false);
  const [dangBoTranDoiKhang, setDangBoTranDoiKhang] = useState(false);

  useEffect(() => {
    setLastFinishedMatchNumber(null);
  }, [currentCourtId]);

  const numbered = useMemo(
    () => numberDoiKhangMatches(events, bracketsByEvent),
    [events, bracketsByEvent],
  );
  const allMatchesFlat = useMemo(
    () => Object.values(bracketsByEvent).flat(),
    [bracketsByEvent],
  );
  const activeOfCourt = (courtId: string) =>
    allMatchesFlat.find(
      (m) => m.courtId === courtId && m.trangThai === "dang_thi",
    ) ?? null;
  const activeOnMyCourt = activeOfCourt(currentCourtId);
  const activeEvent = activeOnMyCourt
    ? eventOf(activeOnMyCourt.eventId)
    : undefined;

  const finishMatch = async (
    match: Match,
    eventId: string,
    lyDo: LyDoKetThuc,
    thangSide: "do" | "xanh" | null,
    live?: LiveMatchState,
  ) => {
    const winnerId =
      !thangSide ? null : thangSide === "do" ? match.athleteRedId : match.athleteBlueId;
    if (thangSide && !winnerId) {
      window.alert("Chưa có VĐV ở góc được chọn.");
      return null;
    }
    if (finishingMatches.current.has(match.id)) return null;
    finishingMatches.current.add(match.id);
    setIsFinishing(true);
    try {
      const saved = await confirmMatchResult(
        match.id,
        winnerId,
        lyDo,
        match.courtId,
        live,
      );
      setBracketsByEvent((prev) => ({
        ...prev,
        [eventId]: (prev[eventId] ?? []).map((m) =>
          m.id === saved.id ? saved : m,
        ),
      }));
      // Chốt nhanh là trận không lên sân, không được làm sân nhảy qua các trận chưa thi.
      if (live && selectedCourt.current === currentCourtId) {
        setLastFinishedMatchNumber(
          numbered.find((x) => x.match.id === saved.id)?.so ?? null,
        );
      }
      await refreshMatches();
      return saved;
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Chưa xác nhận chốt trận: ${error.message}. Hãy kiểm tra lại kết quả.`
          : "Chưa xác nhận chốt trận. Hãy kiểm tra lại kết quả.",
      );
      await refreshMatches();
      return null;
    } finally {
      finishingMatches.current.delete(match.id);
      setIsFinishing(finishingMatches.current.size > 0);
    }
  };

  // Mở, thay và trả trận đều chờ cùng một lệnh từ máy chủ. Danh sách
  // luôn lấy lại theo eventId, kể cả khi hai trận thuộc cùng nội dung.
  const changeCourtMatch = async (next: Match | null, automatic = false) => {
    if (!currentCourtId || switchingCourt.current || isFinishing) return;
    if (!isReady(currentCourtId)) {
      if (!automatic) window.alert("Đang đồng bộ sân. Hãy chờ trước khi đổi trận.");
      return;
    }
    const current = activeOfCourt(currentCourtId);
    if (!next && !current) return;
    if (next && (next.id === current?.id || next.trangThai !== "cho_thi"))
      return;
    if (next && getQuyenSnapshot(currentCourtId)) {
      if (!automatic)
        window.alert(
          "Sân đang có lượt quyền. Hãy kết thúc hoặc bỏ lượt trước khi mở trận.",
        );
      return;
    }
    const requestKey = currentCourtId + "/" + next?.id;
    if (automatic && failedAutoOpen.current === requestKey) return;
    switchingCourt.current = true;
    if (!next) setDangBoTranDoiKhang(true);
    try {
      await switchCourtMatch(currentCourtId, current, next);
      failedAutoOpen.current = null;
      if (next && !automatic && selectedCourt.current === currentCourtId)
        setTab("dieu_hanh_dk");
    } catch (error) {
      // Tránh vòng lặp tự mở lại khi mạng yếu hoặc dữ liệu lịch vừa đổi.
      if (automatic) failedAutoOpen.current = requestKey;
      window.alert(
        hubMessage(error) ?? "Chưa xác nhận được thay đổi sân. Hãy kiểm tra lại lịch và trạng thái sân trước khi thao tác tiếp.",
      );
    } finally {
      await refreshMatches();
      switchingCourt.current = false;
      if (!next) setDangBoTranDoiKhang(false);
    }
  };

  const openIntoCourt = (eventId: string, matchId: string) => {
    const match = bracketsByEvent[eventId]?.find((m) => m.id === matchId);
    if (match) void changeCourtMatch(match);
  };

  const quickFinish = (
    eventId: string,
    matchId: string,
    side: "do" | "xanh" | null,
    lyDo: LyDoKetThuc,
  ) => {
    const match = bracketsByEvent[eventId]?.find((m) => m.id === matchId);
    if (match) finishMatch(match, eventId, lyDo, side);
  };

  const reviseFinishedMatch = async (
    match: Match,
    eventId: string,
    revision: MatchRevision,
  ) => {
    const winnerId = revision.action === "edit" ? revision.winnerId : null;
    const next = bracketsByEvent[eventId]?.find(
      (m) => m.id === match.nextMatchId,
    );
    if (
      next &&
      next.trangThai !== "cho_thi" &&
      next.lyDoKetThuc !== "khong_co_doi_thu" &&
      match.nguoiThangId !== winnerId
    ) {
      const occupant =
        match.nextMatchSlot === "do" ? next.athleteRedId : next.athleteBlueId;
      if (occupant !== winnerId) {
        window.alert(
          "Trận kế tiếp đã bắt đầu. Hãy xử lý vòng sau trước khi đổi người thắng hoặc cho đấu lại.",
        );
        return;
      }
    }
    if (
      revision.action === "replay" &&
      !window.confirm(
        "Cho trận này đấu lại từ đầu? Kết quả hiện tại sẽ bị xoá.",
      )
    )
      return;

    try {
      await reviseMatchResult(match, revision);
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Chưa xác nhận thay đổi: ${error.message}`
          : "Chưa xác nhận thay đổi. Hãy kiểm tra lại kết quả.",
      );
    } finally {
      await refreshMatches();
    }
  };

  const editMatchResult = (
    match: Match,
    eventId: string,
    reason: LyDoKetThuc,
    side: "do" | "xanh" | null,
  ) => {
    const winnerId = !side ? null : side === "do" ? match.athleteRedId : match.athleteBlueId;
    if (side && !winnerId) {
      window.alert("Chưa có VĐV ở góc được chọn.");
      return;
    }
    return reviseFinishedMatch(match, eventId, {
      action: "edit",
      winnerId,
      reason,
    });
  };

  const replayMatch = (match: Match, eventId: string) =>
    reviseFinishedMatch(match, eventId, { action: "replay" });

  const next =
    activeOnMyCourt || dangNghiDoiKhang
      ? undefined
      : nextCourtMatch(numbered, courts, currentCourtId, lastFinishedMatchNumber);
  // Máy chủ cũng chặn. Ở đây chỉ để sân chờ và tự mở lại khi VĐV thi xong ở sân kia.
  const busyAthlete = [next?.match.athleteRedId, next?.match.athleteBlueId].find((id) =>
    id && allMatchesFlat.some((m) => m.trangThai === "dang_thi" && m.courtId !== currentCourtId
      && (m.athleteRedId === id || m.athleteBlueId === id)));
  const vdvDangThiSanKhac =
    next && busyAthlete ? { so: next.so, athleteId: busyAthlete } : null;

  useEffect(() => {
    if (
      !courtReady ||
      !catalogCurrent ||
      !brackets.isCurrent ||
      tab !== "dieu_hanh_dk" ||
      isFinishing ||
      dangBoTranDoiKhang ||
      busyAthlete
    )
      return;
    if (next) void changeCourtMatch(next.match, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tab,
    courtReady,
    catalogCurrent,
    brackets.isCurrent,
    activeOnMyCourt,
    isFinishing,
    dangNghiDoiKhang,
    dangBoTranDoiKhang,
    numbered,
    courts,
    currentCourtId,
    lastFinishedMatchNumber,
    busyAthlete,
  ]);

  const boTranChoBatDauDoiKhang = () => changeCourtMatch(null);

  return {
    numbered,
    activeOnMyCourt,
    activeEvent,
    vdvDangThiSanKhac,
    finishMatch,
    openIntoCourt,
    quickFinish,
    editMatchResult,
    replayMatch,
    boTranChoBatDauDoiKhang,
    dangBoTranDoiKhang,
  };
}

export type CombatSchedule = ReturnType<typeof useCombatSchedule>;

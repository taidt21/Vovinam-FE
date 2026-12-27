import { individualOrders, squadOrders, teamName } from "../../lib/domain/performanceOrders";
import { useEffect, useMemo, useState } from "react";
import type { Athlete, AthleteRecord, CompetitionEvent, Match, Squad } from "../../types";
import {
  generateBracket,
  numberDoiKhangMatches,
  shuffleArray,
} from "../../lib/domain/bracket";
import { apiGet, apiPut } from "../../lib/api/api";
import { laAdmin } from "../../lib/api/adminAuth";
import { fetchEvents } from "../../lib/api/eventsApi";
import { formatEventNhomTuoi, compareNhomTuoi } from "../../lib/utils/nhomTuoi";
import {
  countRegistrations,
  deriveSquadsForEvent,
  getAthletesForEvent,
  isEventDrawn,
  type DerivedSquad,
} from "./participants";
import type { PerformanceOrderWire as PerformanceOrder } from "../../lib/api/performanceOrderApi";

export function useDraw() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [teams, setTeams] = useState<{ id: string; ten: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [tab, setTab] = useState<"quyen" | "doi_khang">("quyen");
  const [selectedId, setSelectedId] = useState("e1");
  const [bracketsByEvent, setBracketsByEvent] = useState<Record<string, Match[]>>({});
  const [orderByEvent, setOrderByEvent] = useState<Record<string, Athlete[]>>({});
  const [squadOrderByEvent, setSquadOrderByEvent] = useState<Record<string, Squad[]>>({});
  const [savingDraw, setSavingDraw] = useState(false);
  const [resettingEventId, setResettingEventId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchEvents(),
      apiGet<AthleteRecord[]>("/dashboard/athletes"),
      apiGet<{ id: string; ten: string }[]>("/dashboard/teams"),
      apiGet<Match[]>("/matches"),
      apiGet<PerformanceOrder[]>("/performance-orders"),
    ])
      .then(([eventsData, athletesData, teamsData, matchesData, ordersData]) => {
        setEvents(eventsData);
        setAthletes(athletesData);
        setTeams(teamsData);

        const byEventMatches: Record<string, Match[]> = {};
        for (const m of matchesData) {
          if (!byEventMatches[m.eventId]) byEventMatches[m.eventId] = [];
          byEventMatches[m.eventId].push(m);
        }
        setBracketsByEvent(byEventMatches);

        setOrderByEvent(individualOrders(ordersData, athletesData, eventsData));
        setSquadOrderByEvent(squadOrders(ordersData, athletesData, teamsData));
      })
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const eventsInTab = useMemo(
    () =>
      events
        .filter((ev) => ev.loai === tab)
        .sort((a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi)),
    [events, tab],
  );
  const drawnIds = useMemo(
    () =>
      new Set(
        events
          .filter((ev) =>
            isEventDrawn(ev, bracketsByEvent, orderByEvent, squadOrderByEvent),
          )
          .map((ev) => ev.id),
      ),
    [events, bracketsByEvent, orderByEvent, squadOrderByEvent],
  );
  const soDangKy = useMemo(
    () => countRegistrations(events, athletes),
    [events, athletes],
  );
  const selected = eventsInTab.find((ev) => ev.id === selectedId) ?? eventsInTab[0];
  const nhomTuoiLabel = selected ? formatEventNhomTuoi(selected.nhomTuoi) : "";
  const athletesOfSelected = selected
    ? getAthletesForEvent(athletes, selected.id, selected.ten)
    : [];
  const squadMembers = (s: Squad): Athlete[] =>
    s.athleteIds
      .map((id) => athletesOfSelected.find((a) => a.id === id))
      .filter((a): a is Athlete => a !== undefined);
  const squadTeamOf = (s: Squad): string => {
    const first = athletesOfSelected.find((a) => s.athleteIds.includes(a.id));
    return first ? teamName(first.teamId, teams) : "—";
  };
  const bracket = selected ? bracketsByEvent[selected.id] : undefined;
  const order = selected ? orderByEvent[selected.id] : undefined;
  const squadsOfSelected: DerivedSquad[] = selected
    ? deriveSquadsForEvent(athletesOfSelected, selected.id, teams)
    : [];
  const squadOrder = selected ? squadOrderByEvent[selected.id] : undefined;
  const isTeamEvent = selected?.hinhThucThi === "doi";

  const soByMatchId = useMemo(() => {
    const numbered = numberDoiKhangMatches(events, bracketsByEvent);
    return new Map(numbered.map((x) => [x.match.id, x.so]));
  }, [events, bracketsByEvent]);

  const handleBocTham = async () => {
    if (!selected) return;
    const matches = generateBracket(athletesOfSelected, selected.id);
    setSavingDraw(true);
    try {
      await apiPut(`/matches/by-event/${selected.id}`, matches);
      setBracketsByEvent((prev) => ({ ...prev, [selected.id]: matches }));
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Chưa xác nhận được kết quả bốc thăm. Tải lại trang để kiểm tra trước khi bốc thăm lại.",
      );
    } finally {
      setSavingDraw(false);
    }
  };

  const handleBocThamQuyen = async () => {
    if (!selected) return;
    const shuffled = shuffleArray(athletesOfSelected);
    setSavingDraw(true);
    try {
      await apiPut(
        `/performance-orders/by-event/${selected.id}?confirmReset=${!!order}`,
        shuffled.map((a, i) => ({ athleteId: a.id, teamId: null, thuTu: i })),
      );
      setOrderByEvent((prev) => ({ ...prev, [selected.id]: shuffled }));
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Chưa xác nhận được thứ tự thi diễn. Tải lại trang để kiểm tra trước khi bốc thăm lại.",
      );
    } finally {
      setSavingDraw(false);
    }
  };

  const handleBocThamSquads = async () => {
    if (!selected) return;
    const shuffled = shuffleArray(squadsOfSelected);
    setSavingDraw(true);
    try {
      await apiPut(
        `/performance-orders/by-event/${selected.id}?confirmReset=${!!squadOrder}`,
        shuffled.map((s, i) => ({
          athleteId: null,
          teamId: s.teamId,
          thuTu: i,
        })),
      );
      setSquadOrderByEvent((prev) => ({ ...prev, [selected.id]: shuffled }));
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Chưa xác nhận được thứ tự thi diễn. Tải lại trang để kiểm tra trước khi bốc thăm lại.",
      );
    } finally {
      setSavingDraw(false);
    }
  };

  const handleResetBocTham = async () => {
    if (!selected || !laAdmin() || resettingEventId) return;

    const loaiDuLieu =
      selected.loai === "doi_khang"
        ? "toàn bộ sơ đồ và các trận đối kháng"
        : "thứ tự thi";

    const confirmed = window.confirm(
      `Reset bốc thăm nội dung “${selected.ten}”?\n\nThao tác này sẽ xóa ${loaiDuLieu} của nội dung này. Danh sách VĐV/đội đăng ký vẫn được giữ nguyên.`,
    );
    if (!confirmed) return;

    setResettingEventId(selected.id);
    try {
      if (selected.loai === "doi_khang") {
        await apiPut(`/matches/by-event/${selected.id}`, []);
        setBracketsByEvent((prev) => {
          const next = { ...prev };
          delete next[selected.id];
          return next;
        });
      } else {
        await apiPut(`/performance-orders/by-event/${selected.id}?confirmReset=true`, []);

        if (selected.hinhThucThi === "doi") {
          setSquadOrderByEvent((prev) => {
            const next = { ...prev };
            delete next[selected.id];
            return next;
          });
        } else {
          setOrderByEvent((prev) => {
            const next = { ...prev };
            delete next[selected.id];
            return next;
          });
        }
      }
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Reset bốc thăm thất bại: ${error.message}`
          : "Reset bốc thăm thất bại — kiểm tra backend đã chạy chưa",
      );
    } finally {
      setResettingEventId(null);
    }
  };
  return {
    events,
    drawnIds,
    soDangKy,
    teams,
    tab,
    setTab,
    setSelectedId,
    bracketsByEvent,
    orderByEvent,
    squadOrderByEvent,
    savingDraw,
    resettingEventId,
    eventsInTab,
    selected,
    nhomTuoiLabel,
    athletesOfSelected,
    squadMembers,
    squadTeamOf,
    bracket,
    order,
    squadsOfSelected,
    squadOrder,
    isTeamEvent,
    soByMatchId,
    handleBocTham,
    handleBocThamQuyen,
    handleBocThamSquads,
    handleResetBocTham,
    loading,
    loadError,
  };
}

export type Draw = ReturnType<typeof useDraw>;

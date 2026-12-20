/** @format */

import { useMemo } from "react";
import type { AthleteRecord, Match, Tournament } from "../../../types";
import { fetchPerformanceOrders } from "../../../lib/api/performanceOrderApi";
import { useHubData } from "../../../lib/realtime/useHubData";
import { apiGet } from "../../../lib/api/api";
import { fetchEvents } from "../../../lib/api/eventsApi";
import { fetchMatches } from "../../../lib/api/matchesApi";
import { fetchQuyenJudgeScores } from "../../../lib/api/quyenJudgeScoreApi";
import { fetchTrongTai } from "../../../lib/api/trongTaiApi";
import { fetchQuyenLuotHoanThanh } from "../../../lib/api/quyenLuotApi";

const catalogEvents = [
  "EventsChanged",
  "AthletesChanged",
  "TeamsChanged",
  "PerformanceOrdersChanged",
];

async function readCatalog() {
  const [events, athletes, teams, orders] = await Promise.all([
    fetchEvents(),
    apiGet<AthleteRecord[]>("/dashboard/athletes"),
    apiGet<{ id: string; ten: string }[]>("/dashboard/teams"),
    fetchPerformanceOrders(),
  ]);
  return { events, athletes, teams, orders };
}

async function readBrackets() {
  const byEvent: Record<string, Match[]> = {};
  for (const match of await fetchMatches()) {
    (byEvent[match.eventId] ??= []).push(match);
  }
  return byEvent;
}

const readTournament = () => apiGet<Tournament>("/tournament");
const scoresChanged = (payload: unknown) =>
  (payload as { kind?: string } | null)?.kind !== "lock";

export function useCompetitionData() {
  const catalog = useHubData(catalogEvents, readCatalog, {
    events: [],
    athletes: [],
    teams: [],
    orders: [],
  });
  const { events, athletes, teams, orders } = catalog.value;
  const catalogCurrent = catalog.isCurrent;
  const loading = catalog.status === "loading";
  const loadError =
    catalog.status === "error"
      ? "Không tải được dữ liệu — kiểm tra kết nối đến máy chủ."
      : null;

  const brackets = useHubData("MatchesChanged", readBrackets, {});
  const {
    value: bracketsByEvent,
    setValue: setBracketsByEvent,
    refresh: refreshMatches,
  } = brackets;

  const scores = useHubData(
    "QuyenScoresChanged",
    fetchQuyenJudgeScores,
    [],
    scoresChanged,
  );
  const completed = useHubData(
    "QuyenTurnsChanged",
    fetchQuyenLuotHoanThanh,
    [],
  );
  const referees = useHubData("TrongTaiChanged", fetchTrongTai, []);
  const { value: quyenJudgeScores, setValue: setQuyenJudgeScores } = scores;
  const { value: quyenLuotHoanThanh, setValue: setQuyenLuotHoanThanh } =
    completed;
  const { value: trongTaiList, refresh: refreshTrongTai } = referees;
  const requiredData = [
    brackets.status,
    scores.status,
    completed.status,
    referees.status,
  ];

  const { value: tournament } = useHubData<Tournament | null>(
    "TournamentChanged",
    readTournament,
    null,
  );

  const athleteById = useMemo(
    () => new Map(athletes.map((a) => [a.id, a])),
    [athletes],
  );
  const teamNames = useMemo(
    () => new Map(teams.map((t) => [t.id, t.ten])),
    [teams],
  );
  const athleteName = (id: string | null) =>
    id ? (athleteById.get(id)?.hoTen ?? "—") : null;
  const athleteTeam = (id: string | null) => {
    const athlete = id ? athleteById.get(id) : undefined;
    return athlete ? (teamNames.get(athlete.teamId) ?? "") : "";
  };
  const athleteGender = (id: string | null) =>
    id ? athleteById.get(id)?.gioiTinh : undefined;
  const athletePhoto = (id: string | null) =>
    id ? (athleteById.get(id)?.anhDaiDien ?? null) : null;
  const eventOf = (eventId: string) => events.find((e) => e.id === eventId);

  return {
    events,
    orders,
    athleteById,
    teamNames,
    athleteName,
    athleteTeam,
    athleteGender,
    athletePhoto,
    eventOf,
    catalogCurrent,
    loading,
    loadError,
    brackets,
    bracketsByEvent,
    setBracketsByEvent,
    refreshMatches,
    scores,
    completed,
    quyenJudgeScores,
    setQuyenJudgeScores,
    quyenLuotHoanThanh,
    setQuyenLuotHoanThanh,
    trongTaiList,
    refreshTrongTai,
    requiredData,
    tournament,
  };
}

export type CompetitionData = ReturnType<typeof useCompetitionData>;

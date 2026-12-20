import { useMemo, useState } from "react";
import type { CompetitionEvent } from "../../../types";
import type { Team, Athlete } from "../types";

export const formatNhomTuoi = (n: number) => `${n}`;
export const PAGE_SIZE = 8;

export function useDirectory(athletes: Athlete[], teams: Team[], events: CompetitionEvent[]) {
  const [search, setSearch] = useState("");
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [page, setPage] = useState(1);
  const teamName = (teamId: string) => teams.find((t) => t.id === teamId)?.ten ?? "—";
  const eventName = (eventId: string) => events.find((e) => e.id === eventId)?.ten ?? "—";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return athletes.filter((a) => {
      const matchTeam = filterTeamId === "all" || a.teamId === filterTeamId;
      if (!matchTeam) return false;
      if (!q) return true;

      const gioiTinhLabel = a.gioiTinh === "nam" ? "nam" : "nữ";
      const eventNames = a.eventIds.map(eventName).join(" ");
      const haystack = [
        a.hoTen,
        String(a.namSinh),
        gioiTinhLabel,
        formatNhomTuoi(a.nhomTuoi),
        teamName(a.teamId),
        eventNames,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athletes, search, filterTeamId, teams, events]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleTeamFilter = (teamId: string) => {
    setFilterTeamId((prev) => (prev === teamId ? "all" : teamId));
    setPage(1);
  };
  const activeTeam = filterTeamId === "all" ? null : teams.find((t) => t.id === filterTeamId);
  return {
    activeTeam,
    search,
    setSearch,
    filterTeamId,
    setFilterTeamId,
    page,
    setPage,
    teamName,
    eventName,
    filtered,
    totalPages,
    pageItems,
    toggleTeamFilter,
  };
}

export type Directory = ReturnType<typeof useDirectory>;

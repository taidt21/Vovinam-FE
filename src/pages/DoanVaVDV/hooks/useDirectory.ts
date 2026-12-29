import { useMemo, useState } from "react";
import type { CompetitionEvent } from "../../../types";
import type { Team, Athlete } from "../types";

export const formatNhomTuoi = (n: number) => `${n}`;
export const PAGE_SIZE = 20;

export function useDirectory(athletes: Athlete[], teams: Team[], events: CompetitionEvent[]) {
  const [search, setSearch] = useState("");
  const [filterTeamId, setFilterTeamId] = useState<string>("all");
  const [chiChuaDangKy, setChiChuaDangKy] = useState(false);
  const [pageInput, setPage] = useState(1);
  const teamName = (teamId: string) => teams.find((t) => t.id === teamId)?.ten ?? "—";
  // Theo thứ tự của danh sách nội dung, để VĐV nào cũng hiện như nhau.
  const eventsOf = (athlete: Athlete) => events.filter((e) => athlete.eventIds.includes(e.id));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return athletes.filter((a) => {
      const matchTeam = filterTeamId === "all" || a.teamId === filterTeamId;
      if (!matchTeam) return false;
      if (chiChuaDangKy && a.eventIds.length > 0) return false;
      if (!q) return true;

      const gioiTinhLabel = a.gioiTinh === "nam" ? "nam" : "nữ";
      const haystack = [
        a.hoTen,
        String(a.namSinh),
        gioiTinhLabel,
        formatNhomTuoi(a.nhomTuoi),
        teamName(a.teamId),
        ...eventsOf(a).map((e) => e.tenNgan),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athletes, search, filterTeamId, chiChuaDangKy, teams, events]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // Xóa hết VĐV ở trang cuối thì lùi về trang trước.
  const page = Math.min(pageInput, totalPages);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleTeamFilter = (teamId: string) => {
    setFilterTeamId((prev) => (prev === teamId ? "all" : teamId));
    setPage(1);
  };
  const toggleChuaDangKy = () => {
    setChiChuaDangKy((prev) => !prev);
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
    eventsOf,
    filtered,
    totalPages,
    pageItems,
    toggleTeamFilter,
    chiChuaDangKy,
    toggleChuaDangKy,
  };
}

export type Directory = ReturnType<typeof useDirectory>;

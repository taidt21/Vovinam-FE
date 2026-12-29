import { useEffect, useState } from "react";
import type { CompetitionEvent } from "../../../types";
import { apiGet } from "../../../lib/api/api";
import { fetchEvents } from "../../../lib/api/eventsApi";
import type { Team, Athlete } from "../types";

export function useRegistrationData() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Tải lại đúng teams + athletes sau mỗi lần sửa — để cột "số VĐV" mỗi
  // đoàn (soVdv, server tự đếm) luôn khớp thật, không phải tự cộng trừ
  // tay ở phía trình duyệt.
  const reloadTeamsAndAthletes = async () => {
    const [teamsData, athletesData] = await Promise.all([
      apiGet<Team[]>("/dashboard/teams"),
      apiGet<Athlete[]>("/dashboard/athletes"),
    ]);
    // Xếp theo tên đoàn rồi tên VĐV để dễ dò với danh sách của từng đoàn.
    const teamNames = new Map(teamsData.map((t) => [t.id, t.ten]));
    const byName = (a: string, b: string) => a.localeCompare(b, "vi");
    setTeams(teamsData.sort((a, b) => byName(a.ten, b.ten)));
    setAthletes(
      athletesData.sort(
        (a, b) =>
          byName(teamNames.get(a.teamId) ?? "", teamNames.get(b.teamId) ?? "") ||
          byName(a.hoTen, b.hoTen),
      ),
    );
  };
  const loadAll = async () => {
    await Promise.all([fetchEvents().then(setEvents), reloadTeamsAndAthletes()]);
  };

  useEffect(() => {
    loadAll()
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  return {
    teams,
    setTeams,
    athletes,
    setAthletes,
    events,
    loading,
    loadError,
    loadAll,
    reloadTeamsAndAthletes,
  };
}

export type RegistrationData = ReturnType<typeof useRegistrationData>;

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

  const loadAll = () =>
    Promise.all([
      fetchEvents(),
      apiGet<Team[]>("/dashboard/teams"),
      apiGet<Athlete[]>("/dashboard/athletes"),
    ]).then(([eventsData, teamsData, athletesData]) => {
      setEvents(eventsData);
      setTeams(teamsData);
      setAthletes(athletesData);
    });

  useEffect(() => {
    loadAll()
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  // Tải lại đúng teams + athletes sau mỗi lần sửa — để cột "số VĐV" mỗi
  // đoàn (soVdv, server tự đếm) luôn khớp thật, không phải tự cộng trừ
  // tay ở phía trình duyệt.
  const reloadTeamsAndAthletes = async () => {
    const [teamsData, athletesData] = await Promise.all([
      apiGet<Team[]>("/dashboard/teams"),
      apiGet<Athlete[]>("/dashboard/athletes"),
    ]);
    setTeams(teamsData);
    setAthletes(athletesData);
  };
  return {
    teams,
    setTeams,
    athletes,
    setAthletes,
    events,
    loading,
    loadError,
    reloadTeamsAndAthletes,
  };
}

export type RegistrationData = ReturnType<typeof useRegistrationData>;

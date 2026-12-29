import type { Athlete, AthleteRecord, Squad, CompetitionEvent } from "../../types";
import type { PerformanceOrderWire } from "../api/performanceOrderApi";
type TeamName = { id: string; ten: string };

export function teamName(teamId: string, teams: { id: string; ten: string }[]): string {
  return teams.find((t) => t.id === teamId)?.ten ?? "—";
}

export function individualOrders(
  orders: PerformanceOrderWire[],
  athletes: AthleteRecord[],
  events: CompetitionEvent[],
) {
  const byEvent: Record<string, Athlete[]> = {};
  const eventTenById = new Map(events.map((e) => [e.id, e.tenDayDu]));
  const grouped = new Map<string, PerformanceOrderWire[]>();

  for (const o of orders.filter((o) => o.athleteId)) {
    if (!grouped.has(o.eventId)) grouped.set(o.eventId, []);
    grouped.get(o.eventId)!.push(o);
  }

  for (const [eventId, list] of grouped) {
    const eventTen = eventTenById.get(eventId) ?? "";
    byEvent[eventId] = [...list]
      .sort((a, b) => a.thuTu - b.thuTu)
      .map((o) => {
        const a = athletes.find((x) => x.id === o.athleteId);
        if (!a) return null;
        const { eventIds: _eventIds, ...rest } = a;
        return { ...rest, noiDung: [eventTen] };
      })
      .filter((a): a is Athlete => a !== null);
  }

  return byEvent;
}

export function squadOrders(
  orders: PerformanceOrderWire[],
  athletes: AthleteRecord[],
  teams: TeamName[],
) {
  const byEvent: Record<string, Squad[]> = {};
  const grouped = new Map<string, PerformanceOrderWire[]>();

  for (const o of orders.filter((o) => o.teamId)) {
    if (!grouped.has(o.eventId)) grouped.set(o.eventId, []);
    grouped.get(o.eventId)!.push(o);
  }

  for (const [eventId, list] of grouped) {
    byEvent[eventId] = [...list]
      .sort((a, b) => a.thuTu - b.thuTu)
      .map((o) => ({
        id: `squad-${eventId}-${o.teamId}`,
        eventId,
        ten: `Đội ${teamName(o.teamId!, teams)}`,
        athleteIds: athletes
          .filter((a) => a.teamId === o.teamId && a.eventIds.includes(eventId))
          .map((a) => a.id),
      }));
  }

  return byEvent;
}

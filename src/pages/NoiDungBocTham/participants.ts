import { teamName } from "../../lib/domain/performanceOrders";
import type { Athlete, AthleteRecord, CompetitionEvent, Match, Squad } from "../../types";

export interface DerivedSquad extends Squad {
  teamId: string;
}

export function getAthletesForEvent(
  athletes: AthleteRecord[],
  eventId: string,
  eventTen: string,
): Athlete[] {
  return athletes
    .filter((a) => Array.isArray(a.eventIds) && a.eventIds.includes(eventId))
    .map(({ eventIds: _eventIds, ...rest }) => ({
      ...rest,
      noiDung: [eventTen],
    }));
}

// Không còn bảng Squads riêng — "đội" chỉ là nhóm VĐV cùng đơn vị, cùng
// đăng ký 1 nội dung đội. Đúng luật: 1 đơn vị chỉ có 1 đội/nội dung, nên
// tên đội = tên đơn vị luôn, không cần đặt tên riêng để phân biệt.
export function deriveSquadsForEvent(
  athletes: Athlete[],
  eventId: string,
  teams: { id: string; ten: string }[],
): DerivedSquad[] {
  const byTeam = new Map<string, string[]>();
  for (const a of athletes) {
    if (!byTeam.has(a.teamId)) byTeam.set(a.teamId, []);
    byTeam.get(a.teamId)!.push(a.id);
  }
  return Array.from(byTeam.entries()).map(([teamId, athleteIds]) => ({
    id: `squad-${eventId}-${teamId}`,
    eventId,
    teamId,
    ten: `Đội ${teamName(teamId, teams)}`,
    athleteIds,
  }));
}

export function isEventDrawn(
  ev: CompetitionEvent,
  bracketsByEvent: Record<string, Match[]>,
  orderByEvent: Record<string, Athlete[]>,
  squadOrderByEvent: Record<string, Squad[]>,
): boolean {
  if (ev.loai === "doi_khang") return !!bracketsByEvent[ev.id];
  if (ev.hinhThucThi === "doi") return !!squadOrderByEvent[ev.id];
  return !!orderByEvent[ev.id];
}

// Số VĐV (nội dung cá nhân) hoặc số đội (nội dung đội) đã đăng ký từng nội dung.
export function countRegistrations(
  events: CompetitionEvent[],
  athletes: AthleteRecord[],
): Map<string, number> {
  return new Map(
    events.map((ev) => {
      const registered = athletes.filter(
        (a) => Array.isArray(a.eventIds) && a.eventIds.includes(ev.id),
      );
      return [
        ev.id,
        ev.hinhThucThi === "doi"
          ? new Set(registered.map((a) => a.teamId)).size
          : registered.length,
      ];
    }),
  );
}

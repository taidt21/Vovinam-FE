import type { Standings } from "../domain/medals";
import { apiGet } from "./api";

export function fetchStandings(eventId?: string): Promise<Standings> {
  const query = eventId ? '?eventId=' + encodeURIComponent(eventId) : '';
  return apiGet<Standings>('/results/standings' + query);
}

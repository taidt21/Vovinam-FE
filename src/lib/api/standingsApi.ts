import type { Standings } from "../domain/medals";
import { apiGet, apiPost } from "./api";

export function fetchStandings(eventId?: string): Promise<Standings> {
  const query = eventId ? '?eventId=' + encodeURIComponent(eventId) : '';
  return apiGet<Standings>('/results/standings' + query);
}

// orderIds xếp từ hạng cao xuống thấp. Máy chủ từ chối nếu điểm đã đổi sau khi trang tải.
export function decideTie(eventId: string, signature: string, orderIds: string[]): Promise<void> {
  return apiPost(`/quyen-results/${eventId}/tie-break`, { signature, orderIds });
}

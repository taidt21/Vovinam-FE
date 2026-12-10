export interface PerformanceOrderWire {
  id: string;
  eventId: string;
  athleteId: string | null;
  teamId: string | null;
  drawCode?: string;
  memberIds?: string[];
  thuTu: number;
}

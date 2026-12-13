import type { Match } from '../../types';
import type { LockedQuyenScore } from '../api/quyenJudgeScoreApi';
import type { QuyenLuotHoanThanhWire } from '../api/quyenLuotApi';
import type { PerformanceOrderWire } from '../api/performanceOrderApi';
import { apiGet } from '../api/api';

export interface DoiKhangMedals {
  vang: string;
  bac: string;
  dong: string[];
}

export interface QuyenRankingEntry {
  athleteId: string | null;
  teamId: string | null;
  diem: number;
  hang: number;
  huyChuong: 1 | 2 | 3 | null;
}

export interface RankingResult {
  hoanThanh: boolean;
  choPhanHang: boolean;
  ranking: QuyenRankingEntry[];
  ties: { signature: string; firstPlace: number; diem: number; orderIds: string[] }[];
}

export interface MedalTally {
  teamId: string;
  vang: number;
  bac: number;
  dong: number;
  diem: number;
}

// Cùng một lần đọc cho kết quả từng nội dung và tổng sắp.
export interface Standings {
  matches: Match[];
  orders: (PerformanceOrderWire & {
    roster?: { hoTen: string; namSinh: number }[] | null;
  })[];
  turns: QuyenLuotHoanThanhWire[];
  scores: LockedQuyenScore[];
  doiKhang: Partial<Record<string, DoiKhangMedals>>;
  quyen: Partial<Record<string, RankingResult>>;
  medalTally: MedalTally[];
}

export function fetchStandings(eventId?: string): Promise<Standings> {
  const query = eventId ? '?eventId=' + encodeURIComponent(eventId) : '';
  return apiGet<Standings>('/results/standings' + query);
}
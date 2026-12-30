import type { Match } from '../../types';
import type { LockedQuyenScore } from '../api/quyenJudgeScoreApi';
import type { QuyenLuotHoanThanhWire } from '../api/quyenLuotApi';
import type { PerformanceOrderWire } from '../api/performanceOrderApi';

// Chung kết mà cả hai cùng bị loại thì không có vàng và có hai bạc.
export interface DoiKhangMedals {
  vang: string | null;
  bac: string[];
  dong: string[];
}

export function xepHuyChuong(medals: DoiKhangMedals): { hang: 1 | 2 | 3; id: string }[] {
  return [
    ...(medals.vang ? [{ hang: 1 as const, id: medals.vang }] : []),
    ...medals.bac.map((id) => ({ hang: 2 as const, id })),
    ...medals.dong.map((id) => ({ hang: 3 as const, id })),
  ];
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
  ties: Tie[];
}

// Nhóm bằng cả tổng điểm và điểm cao nhất ở chỗ quyết định huy chương.
// Đã phân hạng thì orderIds theo đúng thứ hạng BTC chọn.
export interface Tie {
  signature: string;
  firstPlace: number;
  diem: number;
  daPhanHang: boolean;
  orderIds: string[];
}

export function medalOfPlace(place: number, twoBronzes: boolean): 1 | 2 | 3 | null {
  if (place === 1 || place === 2 || place === 3) return place;
  return place === 4 && twoBronzes ? 3 : null;
}

// Xếp một lượt vào vị trí index. Người đang giữ vị trí đó đổi chỗ cho nhau,
// còn đúng một người chưa xếp thì tự vào chỗ trống cuối cùng.
export function placeInTie(order: (string | null)[], id: string, index: number, ids: string[]) {
  const next = [...order];
  const from = next.indexOf(id);
  if (from >= 0) next[from] = next[index];
  next[index] = id;
  const left = ids.filter((x) => !next.includes(x));
  if (left.length === 1) next[next.indexOf(null)] = left[0];
  return next;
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

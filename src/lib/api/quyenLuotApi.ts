import type { LiveQuyenState } from '../../types/liveQuyen';
import { apiGet, apiPost } from './api';

export interface QuyenLuotHoanThanhWire {
  eventId: string;
  athleteId: string | null;
  teamId: string | null;
  lyDo: string;
}

export function fetchQuyenLuotHoanThanh(): Promise<QuyenLuotHoanThanhWire[]> {
  return apiGet<QuyenLuotHoanThanhWire[]>('/quyen-luot-hoan-thanh');
}

type CourtTurn = Pick<LiveQuyenState, 'courtId' | 'eventId' | 'athleteId' | 'teamId' | 'capNhatLuc'>;

export function replayQuyenTurn(turn: CourtTurn): Promise<LiveQuyenState> {
  return apiPost('/quyen-luot-hoan-thanh/replay', turn);
}

export function releaseQuyenTurn(turn: CourtTurn): Promise<void> {
  return apiPost('/quyen-luot-hoan-thanh/release', turn);
}

export function markQuyenLuotHoanThanh(payload: QuyenLuotHoanThanhWire & Partial<CourtTurn>): Promise<void> {
  return apiPost<void>('/quyen-luot-hoan-thanh', payload);
}


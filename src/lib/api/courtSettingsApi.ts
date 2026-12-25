import { apiPut } from './api';

export interface CourtSettings {
  courtId: string;
  tongSoHiep: number;
  thoiGianHiepGiay: number;
  thoiGianNghiGiay: number;
}

// Cùng giới hạn với CourtSettingsRules ở máy chủ.
export const COURT_LIMITS = {
  tongSoHiep: { min: 1, max: 5 },
  thoiGianHiepGiay: { min: 10, max: 600 },
  thoiGianNghiGiay: { min: 10, max: 600 },
};


export function updateCourtSettings(
  courtId: string,
  settings: Omit<CourtSettings, 'courtId'>,
): Promise<void> {
  return apiPut(`/court-settings/${courtId}`, { courtId, ...settings });
}

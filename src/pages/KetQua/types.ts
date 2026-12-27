export interface PerformanceOrderWire {
  id: string;
  eventId: string;
  athleteId: string | null;
  teamId: string | null;
  thuTu: number;
}

export interface TienDo {
  xong: number;
  tong: number;
  coKetQua: boolean;
  choPhanHang: boolean;
}

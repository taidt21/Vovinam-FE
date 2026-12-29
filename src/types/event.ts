import type { EventKind, GioiTinh } from './common';

export interface CompetitionEvent {
  id: string;
  tournamentId: string;
  ten: string; // chỉ tên bài quyền, đối kháng để trống
  tenDayDu: string; // máy chủ ghép sẵn, VD "Đối kháng Nam - dưới 42kg (trên 39kg)"
  tenNgan: string; // cho chỗ đã biết giới tính và nhóm tuổi, VD "Đối kháng 45kg"
  loai: EventKind;
  gioiTinh: GioiTinh | 'hon_hop';
  nhomTuoi: number | 'hon_hop';
  hinhThucThi?: 'ca_nhan' | 'doi';
  // Chỉ đối kháng. canTu là mức cân thấp nhất của hạng "dưới".
  kieuHangCan: 'dung' | 'duoi' | 'tren';
  hangCan?: number;
  canTu?: number;
  thoiGianBaiGiay?: number; // chỉ quyền, trống là không giới hạn
  // Chỉ quyền đồng đội, trống là chưa đặt.
  soNguoiToiThieu?: number;
  soNguoiToiDa?: number;
  daBocTham?: boolean; // khóa sửa nội dung và danh sách đăng ký
  daThi?: boolean; // đang hoặc đã thi, không bốc thăm lại được
}

// Các trường nhập được. Phần còn lại do máy chủ tính.
export type EventForm = Omit<
  CompetitionEvent,
  'id' | 'tournamentId' | 'tenDayDu' | 'tenNgan' | 'daBocTham' | 'daThi'
>;

export interface Squad {
  id: string;
  eventId: string;
  ten: string;
  athleteIds: string[];
}
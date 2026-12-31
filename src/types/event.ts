import type { EventKind, GioiTinh } from './common';

export interface CompetitionEvent {
  id: string;
  tournamentId: string;
  ten: string; // tên quyền đúng như đã ghi, đối kháng để trống
  tenDayDu: string; // quyền thì giống ten, đối kháng do máy chủ ghép, VD "Đối kháng Nam - dưới 42kg (trên 39kg)"
  tenNgan: string; // quyền thì giống ten, đối kháng bỏ giới tính, VD "Đối kháng 45kg"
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
  // Số người mỗi đội là cố định nên hai số luôn bằng nhau, chỉ dữ liệu cũ mới có thể khác.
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
import { apiGet, apiPost, apiPut, apiDelete, apiUpload } from './api';

export interface TrongTaiWire {
  id: string;
  hoTen: string;
  courtId: string | null;
  thuTuGiamDinh: number | null;
  donVi: string | null;
  anhDaiDien: string | null;
  daChonThietBi: boolean;
}

export interface TrongTaiUpsertPayload {
  hoTen: string;
  courtId: string | null;
  thuTuGiamDinh: number | null;
  donVi: string | null;
}

export function fetchTrongTai(): Promise<TrongTaiWire[]> {
  return apiGet<TrongTaiWire[]>('/trong-tai');
}

export function createTrongTai(payload: TrongTaiUpsertPayload): Promise<TrongTaiWire> {
  return apiPost<TrongTaiWire>('/trong-tai', payload);
}

// Chỉ gửi trường cần đổi, trường không gửi thì máy chủ giữ nguyên.
export function updateTrongTai(id: string, payload: Partial<TrongTaiUpsertPayload>): Promise<void> {
  return apiPut<void>(`/trong-tai/${id}`, payload);
}

export function deleteTrongTai(id: string): Promise<void> {
  return apiDelete(`/trong-tai/${id}`);
}

export function uploadTrongTaiAnh(id: string, file: File): Promise<TrongTaiWire> {
  const formData = new FormData();
  formData.append('file', file);
  return apiUpload<TrongTaiWire>(`/trong-tai/${id}/anh`, formData);
}

// Mã riêng máy chủ cấp cho thiết bị đã nhận tên. Phải gửi kèm mọi thao tác
// của giám định, vì id trọng tài là công khai với mọi máy trong mạng.
export function judgeHeaders(deviceToken: string): Record<string, string> {
  return { 'X-Judge-Device': deviceToken };
}

// Nhận tên trên thiết bị này. Ném lỗi kèm lý do nếu tên đang được
// dùng trên máy khác.
export function chonTrongTai(id: string): Promise<{ maThietBi: string }> {
  return apiPost<{ maThietBi: string }>(`/trong-tai/${id}/chon`, {});
}

// Nhả tên ra để chọn lại. Thiết bị của giám định phải gửi mã thiết bị,
// Bàn thư ký nhả hộ bằng tài khoản đang đăng nhập.
export function boChonTrongTai(id: string, deviceToken?: string): Promise<void> {
  return apiPost<void>(
    `/trong-tai/${id}/bo-chon`,
    {},
    deviceToken ? judgeHeaders(deviceToken) : undefined,
  );
}

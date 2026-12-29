// VĐV luôn thuộc đúng một nhóm. Chỉ quyền đồng đội mới có thêm "hon_hop", mở cho mọi nhóm tuổi.
export const NHOM_TUOI_OPTIONS = [1, 2, 3, 4];

export function formatEventNhomTuoi(nt: number | 'hon_hop'): string {
  return nt === 'hon_hop' ? 'Nhóm tuổi hỗn hợp' : `Nhóm tuổi ${nt}`;
}

// "hon_hop" luôn xếp ĐẦU TIÊN khi sắp xếp, không tham gia phép trừ số.
export function compareNhomTuoi(a: number | 'hon_hop', b: number | 'hon_hop'): number {
  if (a === b) return 0;
  if (a === 'hon_hop') return -1;
  if (b === 'hon_hop') return 1;
  return a - b;
}

// Backend lưu nhomTuoi dạng int thuần — quy ước riêng: 0 = "hỗn hợp",
// 1-4 giữ đúng nghĩa cũ. 2 hàm dưới là ranh giới DUY NHẤT chuyển đổi qua
// lại giữa quy ước đó và 'hon_hop' dùng ở tầng giao diện.
export function nhomTuoiToWire(nt: number | 'hon_hop'): number {
  return nt === 'hon_hop' ? 0 : nt;
}

export function nhomTuoiFromWire(n: number): number | 'hon_hop' {
  return n === 0 ? 'hon_hop' : n;
}
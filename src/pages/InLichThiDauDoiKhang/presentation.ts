import type { CompetitionEvent } from "../../types";
import { gioiTinhLabel } from "../../lib/pdf/scheduleLabels";

// Vòng 32 và Vòng 16 gộp chung nhãn "Vòng loại" khi in — các vòng khác
// (Tứ kết, Bán kết, Chung kết...) giữ nguyên như dữ liệu gốc.
export function nhanVong(vong: string): string {
  return vong === "Vòng 32" || vong === "Vòng 16" ? "Vòng loại" : vong;
}

// "Đối kháng Nam - 41kg" -> "41kg" ; "Đối kháng Nữ - Dưới 35kg" -> "Dưới
// 35kg". Chỉ bỏ đúng tiền tố "Đối kháng <giới tính>" ở đầu tên, giữ
// nguyên phần hạng cân dù viết dạng số thường hay "Dưới/Trên X kg" (hệ
// thống không có field riêng cho dạng hạng cân mở, chỉ có tên tự do).
// Không khớp được tiền tố thì giữ nguyên tên gốc, tránh mất chữ.
export function tenHangCan(ten: string, gioiTinh: CompetitionEvent["gioiTinh"]): string {
  const nhan = gioiTinhLabel(gioiTinh);
  const re = new RegExp(`^\\s*đối\\s*kháng\\s*${nhan}\\s*[-–—:]?\\s*`, "i");
  const con = ten.replace(re, "").trim();
  return con || ten;
}

// Bảng màu badge — dùng chung cho preview (web) và PDF, tách hẳn khỏi
// $color-do/$color-xanh/$color-vang sẵn có của app (những màu đó đã
// mang nghĩa riêng: góc đỏ/xanh, HCV) để khỏi gây hiểu lầm badge liên
// quan tới góc đấu.
export type MauBadge = {
  bg: readonly [number, number, number];
  text: readonly [number, number, number];
};
export const rgbCss = (c: readonly [number, number, number]) =>
  `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

// Vòng: 1 dải màu tăng dần độ đậm theo tiến trình giải — càng gần chung
// kết màu càng đậm, để màu tự thể hiện "trận này ở giai đoạn nào" thay
// vì chỉ là trang trí.
const BADGE_VONG: Record<string, MauBadge> = {
  "Vòng loại": {
    bg: [244, 240, 250],
    text: [86, 63, 120],
  },

  "Tứ kết": {
    bg: [224, 214, 239],
    text: [79, 52, 112],
  },

  "Bán kết": {
    bg: [171, 139, 204],
    text: [54, 33, 79],
  },

  "Chung kết": {
    bg: [86, 52, 120],
    text: [255, 255, 255],
  },
};
export const mauVong = (v: string): MauBadge =>
  BADGE_VONG[v] ?? { bg: [230, 230, 230], text: [70, 70, 70] };

// Hạng cân: có tới hàng chục giá trị khác nhau — tô đặc riêng từng màu
// sẽ loạn mắt, nên làm badge VIỀN (không tô nền) thay vì tô đặc như
// Vòng, vừa đỡ rối vừa tạo nhịp khác biệt giữa 2 cột có màu.
export const MAU_HANG_CAN: MauBadge = { bg: [181, 101, 29], text: [140, 78, 22] };

// Màu góc đỏ/xanh — lấy đúng $color-do/$color-xanh của app (không phải
// bảng màu badge riêng ở trên) vì đây đúng nghĩa "góc đấu", khác với
// Vòng/Hạng cân là phân loại chung chung.
export const RGB_DO = [200, 38, 42] as const;
export const RGB_XANH = [27, 75, 143] as const;
export const RGB_TEAM = [107, 114, 128] as const;

export type VdvSide = { ten: string; doi: string | null };

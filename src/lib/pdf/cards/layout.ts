// Ghép nhiều thẻ / trang A4 theo đúng kích thước thẻ tự nhập (rộng x
// cao, mm) — không cố định số cột/hàng nữa, mà tính ngược lại nhét vừa
// bao nhiêu thẻ theo kích thước đó rồi canh giữa trang. Nhờ vậy không
// phụ thuộc mẫu thẻ nào: có mẫu chính thức thì chỉ đổi ảnh nền + toạ độ
// overlay trong file scss, còn phần ghép trang này vẫn dùng nguyên.

export const A4_RONG_MM = 210;
export const A4_CAO_MM = 297;
export const KHE_HO_MM = 5;
export const LE_TOI_THIEU_MM = 8;
export const THE_RONG_MAC_DINH = 94.5;
// Cao mặc định tính lại theo đúng tỉ lệ ảnh mẫu mới (94.5 / (3329/4616))
// — trước là 138, khớp tỉ lệ bản demo cũ, giờ lệch nếu để nguyên.
export const THE_CAO_MAC_DINH = 131;
export const THE_KICH_THUOC_MIN = 20;
// Tỉ lệ đo trực tiếp trên file the-vdv.jpg hiện tại (3329 x 4616px, mẫu
// chính thức — trước là bản demo 921 x 1298px) — dùng làm giá trị khởi
// động để bấm là chạy đúng ngay, không phải đợi ảnh tải xong xử lý bất
// đồng bộ mới có tỉ lệ.
export const TY_LE_THE_MAC_DINH = 3329 / 4616;

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

// Nhét vừa bao nhiêu ô kích thước "dodaiThe" trên 1 trang dài "dodaiTrang",
// chừa ít nhất "leToiThieu" mỗi đầu và "khe" giữa các ô.
function soLuongVua(
  dodaiTrang: number,
  dodaiThe: number,
  khe: number,
  leToiThieu: number,
): number {
  const n = Math.floor((dodaiTrang - 2 * leToiThieu + khe) / (dodaiThe + khe));
  return Math.max(1, n);
}

export function cardLayout(cardWmm: number, cardHmm: number) {
  // Giá trị "an toàn" dùng để tính toán/xuất — ô nhập được gõ tự do
  // (kể cả xoá trắng, số lẻ...), chỉ chặn khi thực sự dùng tới, để
  // không giật lại con số đang gõ dở giữa chừng.
  const cardW = clamp(cardWmm, THE_KICH_THUOC_MIN, A4_RONG_MM - 2 * LE_TOI_THIEU_MM);
  const cardH = clamp(cardHmm, THE_KICH_THUOC_MIN, A4_CAO_MM - 2 * LE_TOI_THIEU_MM);
  const cols = soLuongVua(A4_RONG_MM, cardW, KHE_HO_MM, LE_TOI_THIEU_MM);
  const rows = soLuongVua(A4_CAO_MM, cardH, KHE_HO_MM, LE_TOI_THIEU_MM);
  const moiTrang = cols * rows;

  return { cardW, cardH, cols, rows, moiTrang };
}

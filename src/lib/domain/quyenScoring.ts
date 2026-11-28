// 5 điểm -> bỏ cao nhất + thấp nhất -> CỘNG THẲNG 3 điểm giữa (không chia
// lại cho 3). Chỉ tính khi có ĐỦ ĐÚNG 5 điểm — thiếu/thừa đều trả về null,
// không đoán/nội suy.
export function tinhDiemQuyenTongHop(diemList: number[]): number | null {
  if (diemList.length !== 5) return null;
  const sorted = [...diemList].sort((a, b) => a - b);
  const baGiua = sorted.slice(1, 4);
  // Điểm giám định có hai chữ số thập phân. Cộng theo đơn vị 0,01
  // để hai tổng bằng nhau luôn đi tiếp tới tiêu chí phụ khi xếp hạng.
  if (baGiua.some((d) => Math.round(d * 100) / 100 !== d)) {
    // Dữ liệu cũ có độ chính xác cao hơn: giữ phần lẻ của điểm đã ghi.
    return Number(baGiua.reduce((sum, d) => sum + d, 0).toPrecision(15));
  }
  const tongPhanTram = baGiua.reduce((sum, d) => sum + Math.round(d * 100), 0);
  return tongPhanTram / 100;
}
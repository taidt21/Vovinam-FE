import type { LiveMatchState } from "../../../../types";

// Đóng băng thời gian còn lại ngay lúc gọi. Chỉ tính lượt khi xác nhận tiếp tục.
export function medicalActions(
  live: LiveMatchState,
  remaining: number,
  patch: (change: Partial<LiveMatchState>) => void,
  now: () => number,
) {
  const goiYTe = (side: "do" | "xanh") => {
    patch({
      trangThai: "y_te",
      dangGoiYTe: side,
      yTeBatDauLuc: now(),
      thoiGianConLaiGiay: remaining,
    });
  };

  const vdvOnTiepTuc = () => {
    if (live.trangThai !== "y_te" || !live.dangGoiYTe) return;
    const side = live.dangGoiYTe;
    const hiepKey = side === "do" ? "soLanYTeHiepDo" : "soLanYTeHiepXanh";
    const tranKey = side === "do" ? "soLanYTeDo" : "soLanYTeXanh";
    const hiepMoi = live[hiepKey] + 1;
    const tranMoi = live[tranKey] + 1;
    const thuaTheoHiep = hiepMoi >= 3;
    const thuaTheoTran = tranMoi >= 5;

    if (thuaTheoHiep || thuaTheoTran) {
      const benThang = side === "do" ? "xanh" : "do";
      patch({
        [hiepKey]: hiepMoi,
        [tranKey]: tranMoi,
        dangGoiYTe: null,
        trangThai: "da_ket_thuc",
        nguoiThang: benThang,
        lyDoKetThuc: "qua_so_lan_goi_y_te",
      });
      return;
    }

    patch({
      [hiepKey]: hiepMoi,
      [tranKey]: tranMoi,
      dangGoiYTe: null,
      trangThai: "tam_dung",
      thoiGianConLaiGiay: remaining,
    });
  };

  const huyGoiYTe = () => {
    if (live.trangThai !== "y_te") return;
    patch({
      dangGoiYTe: null,
      trangThai: "tam_dung",
      thoiGianConLaiGiay: remaining,
    });
  };

  const xinThuaTrongYTe = () => {
    if (live.trangThai !== "y_te" || !live.dangGoiYTe) return;
    const benThua = live.dangGoiYTe;
    const benThang = benThua === "do" ? "xanh" : "do";
    patch({
      trangThai: "da_ket_thuc",
      dangGoiYTe: null,
      nguoiThang: benThang,
      lyDoKetThuc: "bo_cuoc",
    });
  };

  return { goiYTe, vdvOnTiepTuc, huyGoiYTe, xinThuaTrongYTe };
}

import type { LiveMatchState } from "../../../../types";

// Máy chủ giữ thời gian còn lại và mốc bắt đầu 60 giây. Chỉ tính lượt khi xác nhận tiếp tục.
export function medicalActions(
  live: LiveMatchState,
  patch: (change: Partial<LiveMatchState>) => void,
) {
  const goiYTe = (side: "do" | "xanh") => {
    patch({
      trangThai: "y_te",
      dangGoiYTe: side,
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
    });
  };

  const huyGoiYTe = () => {
    if (live.trangThai !== "y_te") return;
    patch({
      dangGoiYTe: null,
      trangThai: "tam_dung",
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

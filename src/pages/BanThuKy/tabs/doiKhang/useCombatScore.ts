/** @format */

import { useEffect, useState } from "react";
import type { LiveMatchState } from "../../../../types";
import {
  patchMatchState,
  changeMatchScore,
  tinhNhanThoiGianTran,
} from "../../../../lib/realtime/liveMatchStore";

export function useCombatScore(live: LiveMatchState | null) {
  // Mỗi bên chỉ được hoàn tác thao tác của chính mình trong phiên trận hiện tại.
  type ScoreEdit = { delta: number; logId: string; run?: string };
  const [lichSuDo, setLichSuDo] = useState<ScoreEdit[]>([]);
  const [lichSuXanh, setLichSuXanh] = useState<ScoreEdit[]>([]);
  const [writeError, setWriteError] = useState("");
  useEffect(() => {
    setLichSuDo([]);
    setLichSuXanh([]);
  }, [live?.matchRunId]);

  const reportWriteError = () => setWriteError(
    "Chưa xác nhận được thao tác. Hãy kiểm tra tỷ số và nhật ký sân trước khi thử lại.",
  );
  const patch = (
    changes: Partial<LiveMatchState>,
    scoreAction?: "penaltyDo" | "penaltyXanh" | "restart",
  ) => {
    if (!live) return;
    setWriteError("");
    void patchMatchState(live, changes, scoreAction).catch(reportWriteError);
  };

  const adjustScore = async (side: "do" | "xanh", delta: number) => {
    if (!live) return;
    setWriteError("");
    try {
      const logId = await changeMatchScore(live, side, delta, null, tinhNhanThoiGianTran(live));
      const setHistory = side === "do" ? setLichSuDo : setLichSuXanh;
      setHistory(prev => [...prev, { delta, logId, run: live.matchRunId }]);
    } catch {
      reportWriteError();
    }
  };

  const hoanTac = async (side: "do" | "xanh") => {
    if (!live) return;
    const history = side === "do" ? lichSuDo : lichSuXanh;
    const last = history[history.length - 1];
    if (!last || last.run !== live.matchRunId) return;
    setWriteError("");
    try {
      await changeMatchScore(live, side, last.delta, last.logId, null);
      const setHistory = side === "do" ? setLichSuDo : setLichSuXanh;
      setHistory(prev => prev.filter(edit => edit.logId !== last.logId));
    } catch {
      reportWriteError();
    }
  };

  // Nhắc nhở đủ 3 lần -> trừ 2 điểm + reset về 0 + CỘNG THÊM 1 vào CẢ 2
  // bộ đếm cảnh cáo cùng lúc:
  //   - soCanhCaoHiepDo/Xanh (trong ĐÚNG hiệp này, tự reset mỗi hiệp
  //     mới ở batDauHiep) — đủ 3 -> xử thua ngay.
  //   - soCanhCaoDo/Xanh (cả trận, không bao giờ tự reset) — đủ 4 ->
  //     xử thua ngay, DÙ không hiệp riêng lẻ nào đủ 3 (VD hiệp 1 bị 2,
  //     hiệp 2 bị thêm 2 -> mỗi hiệp riêng chưa đủ 3, nhưng tổng 4 vẫn
  //     thua theo đúng luật này).
  // Kiểm tra hiệp trước, cả trận sau — không quan trọng thứ tự (đủ 1
  // trong 2 là thua), nhưng kiểm tra hiệp trước cho tự nhiên vì đó là
  // ngưỡng thấp hơn, thường chạm tới trước.
  //
  // Xử thua y hệt cách "hết giờ, không hoà" tự chọn thắng ở effect phía
  // trên (tự chuyển trangThai + nguoiThang, vẫn dừng lại đúng màn "Đã
  // có người thắng" chờ BTK bấm xác nhận, không tự nhảy qua trận khác).
  const adjustNhacNho = (side: "do" | "xanh", delta: number) => {
    if (!live) return;
    const key = side === "do" ? "nhacNhoDo" : "nhacNhoXanh";
    const penalty = side === "do" ? "penaltyDo" : "penaltyXanh";
    const canhCaoKey = side === "do" ? "soCanhCaoDo" : "soCanhCaoXanh";
    const canhCaoHiepKey =
      side === "do" ? "soCanhCaoHiepDo" : "soCanhCaoHiepXanh";
    const next = Math.max(0, live[key] + delta);

    if (delta > 0 && next >= 3) {
      const canhCaoHiepMoi = live[canhCaoHiepKey] + 1;
      const canhCaoTranMoi = live[canhCaoKey] + 1;
      const thuaTheoHiep = canhCaoHiepMoi >= 3;
      const thuaTheoTran = canhCaoTranMoi >= 4;

      if (thuaTheoHiep || thuaTheoTran) {
        const benThang = side === "do" ? "xanh" : "do";
        patch({
          [key]: 0,
          [canhCaoHiepKey]: canhCaoHiepMoi,
          [canhCaoKey]: canhCaoTranMoi,
          trangThai: "da_ket_thuc",
          nguoiThang: benThang,
          lyDoKetThuc: "xu_thua_canh_cao",
        } as Partial<LiveMatchState>, penalty);
      } else {
        patch({
          [key]: 0,
          [canhCaoHiepKey]: canhCaoHiepMoi,
          [canhCaoKey]: canhCaoTranMoi,
        } as Partial<LiveMatchState>, penalty);
      }
    } else {
      patch({ [key]: next } as Partial<LiveMatchState>);
    }
  };

  const restartMatch = () => {
    if (!live) return;
    if (
      !window.confirm(
        "Đấu lại từ đầu? Toàn bộ điểm, nhắc nhở, cảnh cáo, số lần gọi y tế và tiến trình hiệp hiện tại sẽ bị xóa.",
      )
    )
      return;
    patch({
      trangThai: "cho_bat_dau",
      hiepHienTai: 0,
      thoiGianConLaiGiay: live.thoiGianHiepGiay,
      diemDaChinhTay: false,
      nhacNhoDo: 0,
      nhacNhoXanh: 0,
      soCanhCaoDo: 0,
      soCanhCaoXanh: 0,
      soCanhCaoHiepDo: 0,
      soCanhCaoHiepXanh: 0,
      dangGoiYTe: null,
      yTeBatDauLuc: 0,
      soLanYTeDo: 0,
      soLanYTeXanh: 0,
      soLanYTeHiepDo: 0,
      soLanYTeHiepXanh: 0,
      nguoiThang: null,
    }, "restart");
  };

  return {
    patch,
    writeError,
    adjustScore,
    hoanTac,
    adjustNhacNho,
    restartMatch,
    canUndo: { do: lichSuDo.length > 0, xanh: lichSuXanh.length > 0 },
  };
}

export type CombatScore = ReturnType<typeof useCombatScore>;

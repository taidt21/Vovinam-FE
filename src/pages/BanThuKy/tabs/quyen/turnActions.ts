import type { LiveQuyenState, LyDoKetThucQuyen } from "../../../../types/liveQuyen";
import {
  applyConfirmedQuyenState,
  publishQuyenState,
  restWaitingQuyen,
} from "../../../../lib/realtime/liveQuyenStore";
import { serverNow } from "../../../../lib/realtime/serverClock";
import { playBellSound } from "../../../../lib/audio/matchBell";
import {
  markQuyenLuotHoanThanh,
  releaseQuyenTurn,
  replayQuyenTurn,
  type QuyenLuotHoanThanhWire,
} from "../../../../lib/api/quyenLuotApi";

export interface TurnCallbacks {
  onLuotXong: (marked: QuyenLuotHoanThanhWire) => void;
  onThiLai: (turn: LiveQuyenState) => void;
  onXemTongKet: (marked: QuyenLuotHoanThanhWire) => Promise<boolean>;
}

interface TurnContext extends TurnCallbacks {
  courtId: string;
  live: LiveQuyenState;
  daTroi: number;
  savingTurn: boolean;
  setSavingTurn: (value: boolean) => void;
  dangBoLuotChoBatDau: boolean;
  setDangBoLuotChoBatDau: (value: boolean) => void;
  refreshLocks: () => void;
}

export function turnActions({
  live,
  courtId,
  daTroi,
  savingTurn,
  setSavingTurn,
  dangBoLuotChoBatDau,
  setDangBoLuotChoBatDau,
  refreshLocks,
  onLuotXong,
  onThiLai,
  onXemTongKet,
}: TurnContext) {
  // Máy chủ báo cờ nghỉ trước khi gỡ lượt để không tự mở lại.
  const boLuotChoBatDau = async () => {
    if (dangBoLuotChoBatDau) return;
    setDangBoLuotChoBatDau(true);
    try {
      await restWaitingQuyen(live);
    } catch {
      window.alert("Không thể cho sân nghỉ — kiểm tra kết nối/backend rồi thử lại.");
    } finally {
      setDangBoLuotChoBatDau(false);
    }
  };

  const patch = async (p: Partial<LiveQuyenState>) => {
    if (savingTurn || dangBoLuotChoBatDau) return;
    setSavingTurn(true);
    try {
      await publishQuyenState({ ...live, ...p }, live);
      if (live.trangThai === "cho_bat_dau" && p.trangThai === "dang_thi") playBellSound();
    } catch {
      window.alert(
        "Chưa xác nhận được thay đổi. Hãy kiểm tra lại lượt thi và đồng hồ trên sân.",
      );
    } finally {
      setSavingTurn(false);
    }
  };

  const batDau = () => {
    patch({ trangThai: "dang_thi", capNhatDongHoLuc: serverNow() });
  };
  const tamDung = () => patch({ trangThai: "tam_dung", thoiGianDaTroiGiay: daTroi });
  const tiepTuc = () => patch({ trangThai: "dang_thi", capNhatDongHoLuc: serverNow() });

  const ketThuc = (reason: LyDoKetThucQuyen) => {
    patch({
      trangThai: "da_ket_thuc",
      lyDoKetThuc: reason,
      thoiGianDaTroiGiay: daTroi,
    });
  };

  const turn = {
    courtId,
    eventId: live.eventId,
    athleteId: live.athleteId,
    teamId: live.teamId,
    capNhatLuc: live.capNhatLuc,
  };

  const xongHan = async (showSummary: boolean) => {
    if (savingTurn) return;
    setSavingTurn(true);
    const marked = { ...turn, lyDo: live.lyDoKetThuc ?? "hoan_thanh" };
    try {
      await markQuyenLuotHoanThanh(marked);
      onLuotXong(marked);
      if (showSummary && !(await onXemTongKet(marked))) return;
      await releaseQuyenTurn(turn);
      applyConfirmedQuyenState(live, null);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? `Chưa xác nhận xong lượt: ${err.message}`
          : "Hãy kiểm tra kết nối rồi thử lại.",
      );
    } finally {
      setSavingTurn(false);
    }
  };

  const choThiLai = async () => {
    if (
      savingTurn ||
      !window.confirm(
        "Cho thi lại từ đầu? Điểm, khoá điểm và dấu hoàn thành của lượt này sẽ được xoá. Đồng hồ sẽ về 0.",
      )
    )
      return;
    setSavingTurn(true);
    try {
      const restarted = await replayQuyenTurn(turn);
      // Nếu chỉ nhận lại phản hồi của yêu cầu cũ, lượt mới có thể đã bắt đầu.
      if (restarted.trangThai === "cho_bat_dau") {
        onThiLai(live);
        void refreshLocks();
      }
      applyConfirmedQuyenState(live, restarted);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? `Chưa xác nhận thi lại: ${err.message}`
          : "Hãy kiểm tra kết nối rồi thử lại.",
      );
    } finally {
      setSavingTurn(false);
    }
  };

  return { boLuotChoBatDau, batDau, tamDung, tiepTuc, ketThuc, xongHan, choThiLai };
}

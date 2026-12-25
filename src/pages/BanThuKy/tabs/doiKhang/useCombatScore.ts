/** @format */

import { useEffect, useState } from "react";
import type { LiveMatchState } from "../../../../types";
import {
  changeReminder,
  hubMessage,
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
    scoreAction?: "restart",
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

  // Đủ 3 nhắc nhở thì máy chủ trừ 2 điểm và thêm 1 cảnh cáo, đủ ngưỡng thì xử thua.
  // Bấm trừ khi đang 0 nhắc nhở là hoàn tác cảnh cáo vừa ghi trong hiệp.
  const adjustNhacNho = (side: "do" | "xanh", delta: 1 | -1) => {
    if (!live) return;
    setWriteError("");
    void changeReminder(live, side, delta).catch((error) => {
      const message = hubMessage(error);
      if (message) setWriteError(message);
      else reportWriteError();
    });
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
      diemDaChinhTay: false,
      nhacNhoDo: 0,
      nhacNhoXanh: 0,
      soCanhCaoDo: 0,
      soCanhCaoXanh: 0,
      soCanhCaoHiepDo: 0,
      soCanhCaoHiepXanh: 0,
      dangGoiYTe: null,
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

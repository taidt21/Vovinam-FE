/** @format */

import { ArrowLeft, Award } from "lucide-react";
import type { Match } from "../../../types";
import type { LiveMatchState } from "../../../types/live";
import type { MatchLogEntry } from "../../../lib/realtime/pressLightClient";
import MatchLogPanel from "../../../components/MatchLogPanel/MatchLogPanel";
import { LY_DO_OPTIONS } from "../helpers";
import CombatCorner from "./doiKhang/CombatCorner";
import { nhanVong } from "./doiKhang/scheduleStatus";
import styles from "./doiKhang/DieuHanhDoiKhang.module.scss";

// Xem lại một trận đối kháng đã kết thúc, chỉ đọc. matchState và log là dữ liệu
// đã lưu, không qua SignalR và không tự cập nhật.
export default function XemLaiDoiKhangTab({
  match,
  eventTen,
  so,
  athleteName,
  athleteTeam,
  matchState,
  log,
  onBack,
}: {
  match: Match;
  eventTen: string;
  so?: number;
  athleteName: (id: string | null) => string | null;
  athleteTeam: (id: string | null) => string;
  matchState: LiveMatchState;
  log: MatchLogEntry[];
  onBack: () => void;
}) {
  const lyDoLabel =
    LY_DO_OPTIONS.find((o) => o.value === matchState.lyDoKetThuc)?.label ??
    matchState.lyDoKetThuc ??
    "—";

  const live: LiveMatchState = { ...matchState, trangThai: "da_ket_thuc" };
  const goc = (side: "do" | "xanh") => {
    const id = side === "do" ? match.athleteRedId : match.athleteBlueId;
    return (
      <CombatCorner side={side} live={live} name={athleteName(id)} team={athleteTeam(id)} />
    );
  };

  return (
    <div className={styles.dieuHanh}>
      <div className={styles.matchMeta}>
        {so && <span className={styles.matchNoTag}>#{so}</span>}
        <strong>{eventTen}</strong>
        <span>{nhanVong(match.vong)}</span>
        <span className={styles.pausedTag}>Đang xem lại, chỉ đọc</span>
      </div>

      <div className={styles.scoreBoardBig}>
        {goc("do")}
        <div className={styles.timerCol}>
          <div className={styles.endedBox}>
            <Award size={28} />
            {matchState.nguoiThang && (
              <span
                className={
                  matchState.nguoiThang === "do" ? styles.sideTagDo : styles.sideTagXanh
                }>
                {matchState.nguoiThang === "do" ? "ĐỎ THẮNG" : "XANH THẮNG"}
              </span>
            )}
            <p className={styles.endedReason}>Lý do: {lyDoLabel}</p>
            <button className={styles.sideBtn} onClick={onBack}>
              <ArrowLeft size={16} /> Quay lại
            </button>
          </div>
        </div>
        {goc("xanh")}
      </div>

      <MatchLogPanel courtId={match.courtId ?? ""} staticLog={log} />
    </div>
  );
}

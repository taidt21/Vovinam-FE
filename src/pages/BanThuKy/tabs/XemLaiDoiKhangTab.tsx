/** @format */

import { ArrowLeft, Award } from "lucide-react";
import type { Match } from "../../../types";
import type { LiveMatchState } from "../../../types/live";
import type { MatchLogEntry } from "../../../lib/realtime/pressLightClient";
import MatchLogPanel from "../../../components/MatchLogPanel/MatchLogPanel";
import { ketQuaXemLai, nhanLyDo } from "../helpers";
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
  // Kết quả chính thức nằm ở trận đấu. Bản lưu trên sân là lúc trận vừa dừng, không đổi theo khi sửa kết quả.
  const { nguoiThang, lyDo, daSua } = ketQuaXemLai(match, matchState);

  const live: LiveMatchState = { ...matchState, trangThai: "da_ket_thuc", nguoiThang, lyDoKetThuc: lyDo };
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
            <span
              className={
                nguoiThang === "do"
                  ? styles.sideTagDo
                  : nguoiThang === "xanh" ? styles.sideTagXanh : styles.sideTagNone
              }>
              {nguoiThang === "do"
                ? "ĐỎ THẮNG"
                : nguoiThang === "xanh" ? "XANH THẮNG" : "KHÔNG AI THẮNG"}
            </span>
            <p className={styles.endedReason}>Lý do: {nhanLyDo(lyDo)}</p>
            {daSua && (
              <p className={styles.endedReason}>
                Kết quả đã được sửa sau trận. Điểm và nhật ký là lúc trận vừa dừng.
              </p>
            )}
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

/** @format */

import { Lock, Unlock } from "lucide-react";
import { type QuyenJudgeScoreWire } from "../../../../lib/api/quyenJudgeScoreApi";
import type { TrongTaiWire } from "../../../../lib/api/trongTaiApi";
import styles from "../../BanThuKy.module.scss";

type Props = {
  courtId: string;
  trongTaiList: TrongTaiWire[];
  scores: QuyenJudgeScoreWire[];
  daKhoa: boolean;
  tongHop: number | null;
  savingTurn: boolean;
  onToggleLock: () => void;
};

export default function QuyenJudgePanel({
  courtId,
  trongTaiList,
  scores,
  daKhoa,
  tongHop,
  savingTurn,
  onToggleLock,
}: Props) {
  // 5 giám định ĐANG HOẠT ĐỘNG tại đúng sân này, xếp theo đúng số vị trí
  // Bàn thư ký đã gán — không phải theo thứ tự gửi điểm.
  const giamDinhSan = trongTaiList
    .filter((t) => t.courtId === courtId && t.thuTuGiamDinh !== null)
    .sort((a, b) => (a.thuTuGiamDinh ?? 0) - (b.thuTuGiamDinh ?? 0));

  return (
    <section className={styles.quyenJudgePanel} aria-label="Điểm giám định">
      <div className={styles.panelHeading}>
        <h2>Điểm giám định</h2>
        <span className={scores.length >= 5 ? styles.badgeDone : styles.badge}>
          Đã chấm {Math.min(scores.length, 5)}/5
        </span>
      </div>

      <ol className={styles.quyenJudgeList}>
        {[1, 2, 3, 4, 5].map((n) => {
          const gd = giamDinhSan.find((t) => t.thuTuGiamDinh === n);
          const diem = gd
            ? scores.find((s) => s.giamKhaoId === gd.id)?.diem
            : undefined;
          return (
            <li key={n}>
              <span className={styles.judgeIndex}>{n}</span>
              <span className={gd ? styles.judgeName : styles.judgeMissing}>
                {gd ? gd.hoTen : "Chưa gán giám định"}
              </span>
              {diem !== undefined ? (
                <strong className={styles.judgeScore}>{diem}</strong>
              ) : (
                <span className={styles.judgePending}>{gd ? "Chờ điểm" : "—"}</span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Tổng chỉ hiện sau khi khoá, giống màn hình công khai: bấm khoá là mốc công bố. */}
      {tongHop !== null && daKhoa && (
        <div className={styles.quyenResultBox}>
          <span>Kết quả tổng hợp</span>
          <strong>{tongHop.toFixed(2)}</strong>
        </div>
      )}

      {/* Lượt lỡ bị khoá từ trước khi đủ 5 điểm. */}
      {tongHop === null && daKhoa && (
        <p className={styles.warningNote}>
          Đã khoá nhưng chưa đủ 5 điểm giám định nên chưa có tổng. Bấm nút bên dưới để mở
          khoá, đợi đủ điểm rồi khoá lại.
        </p>
      )}

      {/* Khoá điểm: máy chủ chặn giám định gửi hoặc sửa thêm cho đúng lượt này.
          Chỉ cho khoá khi đã có tổng hợp lệ; mở khoá thì lúc nào cũng được. */}
      <button
        className={daKhoa || tongHop === null ? styles.btnGhost : styles.btnPrimary}
        disabled={savingTurn || (!daKhoa && tongHop === null)}
        title={
          !daKhoa && tongHop === null
            ? "Cần đủ 5 giám định gửi điểm mới khoá được"
            : undefined
        }
        onClick={onToggleLock}>
        {daKhoa ? (
          <>
            <Lock size={16} /> Đã khoá điểm — bấm để mở lại
          </>
        ) : (
          <>
            <Unlock size={16} /> Khoá điểm
          </>
        )}
      </button>
    </section>
  );
}

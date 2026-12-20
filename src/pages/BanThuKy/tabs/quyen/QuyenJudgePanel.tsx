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
    <div className={styles.quyenJudgePanel}>
      <div className={styles.panelHeading}>
        <div>
          <span className={styles.panelEyebrow}>Tổ giám định</span>
          <strong>Điểm chấm</strong>
        </div>
        <span className={styles.judgeCountBadge}>
          {Math.min(scores.length, 5)}/5 đã chấm
        </span>
      </div>

      <div className={styles.quyenJudgeList}>
        {[1, 2, 3, 4, 5].map((n) => {
          const gd = giamDinhSan.find((t) => t.thuTuGiamDinh === n);
          const diem = gd
            ? scores.find((s) => s.giamKhaoId === gd.id)?.diem
            : undefined;
          return (
            <div
              key={n}
              className={`${styles.quyenJudgeCell} ${
                diem !== undefined ? styles.quyenJudgeCellScored : ""
              }`}>
              <div className={styles.judgeIndex}>{n}</div>
              <div className={styles.quyenJudgeInfo}>
                <span className={styles.quyenJudgeLabel}>Giám định {n}</span>
                <span className={styles.quyenJudgeName}>
                  {gd ? gd.hoTen : "Chưa gán giám định"}
                </span>
              </div>
              <span
                className={
                  diem !== undefined
                    ? styles.quyenJudgeScore
                    : styles.quyenJudgeScorePending
                }>
                {diem !== undefined ? diem : gd ? "Chờ điểm" : "—"}
              </span>
            </div>
          );
        })}
      </div>

      <div className={styles.judgeProgressSummary}>
        <div className={styles.judgeProgressTrack}>
          <span style={{ width: `${Math.min(scores.length, 5) * 20}%` }} />
        </div>
        <span>{Math.min(scores.length, 5)} / 5 giám định đã gửi điểm</span>
      </div>

      {/* Chỉ hiện SAU KHI khoá — y hệt lý do màn hình công khai đã ẩn
          (xem QuyenCongKhaiScreen.tsx): điểm từng giám định đã hiện
          sẵn ngay phía trên rồi (để BTK soát), nhưng con số TỔNG HỢP
          đã tính sẵn thì để BTK chủ động khoá mới hiện — tạo đúng 1
          mốc "chốt xong, xem kết quả", không lộ ra ngay khi vừa đủ
          5 điểm. */}
      {tongHop !== null && daKhoa && (
        <div className={styles.quyenResultBox}>
          <div>
            <span>Kết quả tổng hợp</span>
            <small>Điểm hợp lệ sau khi tổng hợp</small>
          </div>
          <strong>{tongHop.toFixed(2)}</strong>
        </div>
      )}

      {/* Phòng hờ cho lượt đã lỡ bị khoá TỪ TRƯỚC lúc chưa đủ 5 điểm
          (trước khi có điều kiện chặn nút ở trên) — không để im
          lặng không hiện gì, dễ hiểu nhầm là lỗi. Bấm "bấm để mở
          lại" ngay trên nút khoá để gỡ, đợi đủ điểm rồi khoá lại. */}
      {tongHop === null && daKhoa && (
        <div className={styles.quyenLockIncompleteNote}>
          Đã khoá nhưng CHƯA đủ 5 điểm giám định — không có tổng hợp lệ. Bấm nút
          bên dưới để mở khoá, đợi đủ điểm rồi khoá lại.
        </div>
      )}

      {/* Khoá điểm — chặn giám định gửi/sửa thêm cho ĐÚNG lượt này,
          bất kể họ gửi từ thiết bị nào (chặn ở backend, không phải
          chỉ ẩn nút bên đây). Dùng khi BTK coi kết quả đã CHỐT, tránh
          trường hợp 1 giám định lỡ tay bấm gửi lại sau khi đã công
          bố, làm đổi kết quả đã thông báo.

          LỖI THẬT đã gặp: trước đây nút này bấm được BẤT KỲ LÚC NÀO,
          kể cả khi CHƯA đủ 5 điểm giám định — khoá vẫn "thành công"
          (nút vẫn đổi tên), nhưng không có tổng điểm hợp lệ nào để
          hiện (tinhDiemQuyenTongHop bắt buộc đúng 5 điểm mới tính),
          nên BTK bấm khoá xong mà không thấy điểm đâu cả, tưởng lỗi
          hiển thị — thật ra lỗi từ chỗ cho khoá quá sớm. Chặn LUÔN
          từ gốc: chỉ CHO PHÉP khoá (không áp dụng lúc MỞ khoá) khi
          đã có tongHop hợp lệ. */}
      <button
        className={daKhoa ? styles.quyenUnlockBtn : styles.quyenLockBtn}
        disabled={savingTurn || (!daKhoa && tongHop === null)}
        title={
          !daKhoa && tongHop === null
            ? "Cần đủ 5 giám định gửi điểm mới khoá được"
            : undefined
        }
        onClick={onToggleLock}>
        {daKhoa ? (
          <>
            <Lock size={15} /> Đã khoá điểm — bấm để mở lại
          </>
        ) : (
          <>
            <Unlock size={15} /> Khoá điểm
          </>
        )}
      </button>
    </div>
  );
}

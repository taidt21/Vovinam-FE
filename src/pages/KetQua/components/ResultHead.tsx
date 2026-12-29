import { CheckCircle2 } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import type { TienDo } from "../types";
import styles from "../KetQua.module.scss";

// Tên nội dung, nhóm tuổi và tiến độ thi. Tên đầy đủ đã có hình thức thi, giới tính và hạng cân.
export default function ResultHead({
  event,
  tienDo: { xong, tong, coKetQua, choPhanHang },
  donVi,
}: {
  event: CompetitionEvent;
  tienDo: TienDo;
  donVi: string;
}) {
  return (
    <div className={styles.detailHead}>
      <div>
        <h2 className={styles.detailTitle}>{event.tenDayDu}</h2>
        <div className={styles.badges}>
          <span className={styles.badge}>{formatEventNhomTuoi(event.nhomTuoi)}</span>
          {event.gioiTinh === "hon_hop" && <span className={styles.badge}>Nam và nữ</span>}
          {coKetQua ? (
            <span className={styles.badgeDone}>
              <CheckCircle2 size={14} aria-hidden="true" /> Đã có kết quả
            </span>
          ) : (
            choPhanHang && <span className={styles.badgeWait}>Chờ phân hạng</span>
          )}
        </div>
      </div>
      <div className={styles.progress}>
        <strong>
          {xong}/{tong}
        </strong>{" "}
        {donVi} đã xong
        <progress value={xong} max={tong || 1} aria-label={`Số ${donVi} đã xong`} />
      </div>
    </div>
  );
}

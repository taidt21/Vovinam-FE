import { CheckCircle2 } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import type { TienDo } from "../types";
import styles from "../KetQua.module.scss";

// Tên nội dung, các nhãn phân loại và tiến độ thi.
export default function ResultHead({
  event,
  tienDo: { xong, tong, coKetQua, choPhanHang },
  donVi,
}: {
  event: CompetitionEvent;
  tienDo: TienDo;
  donVi: string;
}) {
  const gioiTinh =
    event.gioiTinh === "nam" ? "Nam" : event.gioiTinh === "nu" ? "Nữ" : "Nam và nữ";
  // Tên nội dung thường đã ghi hạng cân kèm "dưới" hoặc "trên", không lặp lại.
  const hangCan =
    event.hangCan != null && !event.ten.includes(String(event.hangCan)) ? event.hangCan : null;

  return (
    <div className={styles.detailHead}>
      <div>
        <h2 className={styles.detailTitle}>{event.ten}</h2>
        <div className={styles.badges}>
          <span className={styles.badge}>
            {event.nhomTuoi === "hon_hop"
              ? "Nhóm tuổi hỗn hợp"
              : formatEventNhomTuoi(event.nhomTuoi)}
          </span>
          <span className={styles.badge}>{gioiTinh}</span>
          {hangCan != null && <span className={styles.badge}>{hangCan} kg</span>}
          {event.loai === "quyen" && (
            <span className={styles.badge}>
              {event.hinhThucThi === "doi" ? "Đồng đội" : "Cá nhân"}
            </span>
          )}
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

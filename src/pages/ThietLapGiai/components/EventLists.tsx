import { Pencil, Trash2 } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { gioiTinhLabel, soNguoiLabel } from "../../../lib/utils/eventLabels";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../ThietLapGiai.module.scss";
import { hinhThucLabel, groupByNhomTuoi, moTaHangCan } from "../eventLabels";

function genderClass(gioiTinh: CompetitionEvent["gioiTinh"]) {
  return gioiTinh === "nam"
    ? styles.genderMale
    : gioiTinh === "nu"
      ? styles.genderFemale
      : styles.genderMixed;
}

function EventActions({
  event,
  onEdit,
  onDelete,
}: {
  event: CompetitionEvent;
  onEdit: (ev: CompetitionEvent) => void;
  onDelete: (ev: CompetitionEvent) => void;
}) {
  return (
    <div className={styles.rowActions}>
      <button
        type="button"
        onClick={() => onEdit(event)}
        aria-label={`Sửa ${event.tenDayDu}`}
        disabled={event.daBocTham}
        title={
          event.daBocTham
            ? "Đã bốc thăm nên không sửa được. Reset bốc thăm trước nếu nội dung chưa thi."
            : "Chỉnh sửa"
        }
      >
        <Pencil size={16} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(event)}
        aria-label={`Xóa ${event.tenDayDu}`}
        disabled={event.daThi}
        title={event.daThi ? "Còn lượt trên sân hoặc đã có dữ liệu thi đấu, không thể xóa." : "Xóa"}
        className={styles.dangerBtn}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export function DoiKhangEventList({
  events,
  onEdit,
  onDelete,
}: {
  events: CompetitionEvent[];
  onEdit: (ev: CompetitionEvent) => void;
  onDelete: (ev: CompetitionEvent) => void;
}) {
  const genderOrder: CompetitionEvent["gioiTinh"][] = ["nam", "nu", "hon_hop"];

  return (
    <div className={styles.catalogList}>
      {groupByNhomTuoi(events).map(({ nhomTuoi, events: ageEvents }) => (
        <section key={String(nhomTuoi)} className={styles.ageGroup}>
          <div className={styles.ageGroupHeader}>
            <h3>{formatEventNhomTuoi(nhomTuoi)}</h3>
            <span>{ageEvents.length} nội dung</span>
          </div>

          <div>
            {genderOrder.map((gender) => {
              const genderEvents = ageEvents
                .filter((ev) => ev.gioiTinh === gender)
                .map((ev) => ({ ev, can: moTaHangCan(ev) }))
                .sort(
                  (a, b) =>
                    (a.ev.hangCan ?? 0) - (b.ev.hangCan ?? 0) || a.can.thuTu - b.can.thuTu,
                );
              if (genderEvents.length === 0) return null;

              return (
                <div key={gender} className={styles.genderGroup}>
                  <div className={styles.genderGroupHeader}>
                    <span className={genderClass(gender)}>
                      {gioiTinhLabel(gender)}
                    </span>
                    <span>{genderEvents.length} hạng cân</span>
                  </div>

                  <div className={styles.weightGrid}>
                    {genderEvents.map(({ ev, can }) => (
                      <article key={ev.id} className={styles.weightCard}>
                        <div>
                          <strong>{can.nhan}</strong>
                          {can.phu && <p>{can.phu}</p>}
                        </div>
                        <EventActions event={ev} onEdit={onEdit} onDelete={onDelete} />
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function QuyenEventList({
  events,
  onEdit,
  onDelete,
}: {
  events: CompetitionEvent[];
  onEdit: (ev: CompetitionEvent) => void;
  onDelete: (ev: CompetitionEvent) => void;
}) {
  return (
    <div className={styles.catalogList}>
      {groupByNhomTuoi(events).map(({ nhomTuoi, events: ageEvents }) => (
        <section key={String(nhomTuoi)} className={styles.ageGroup}>
          <div className={styles.ageGroupHeader}>
            <h3>{formatEventNhomTuoi(nhomTuoi)}</h3>
            <span>{ageEvents.length} nội dung</span>
          </div>

          <div>
            <div className={styles.quyenTableHead} aria-hidden="true">
              <span>Nội dung</span>
              <span>Giới tính</span>
              <span>Hình thức</span>
              <span>Số người</span>
              <span>Thời gian</span>
              <span />
            </div>
            {ageEvents.map((ev) => (
              <div key={ev.id} className={styles.quyenRow}>
                <strong>{ev.ten}</strong>
                <div>
                  <span className={genderClass(ev.gioiTinh)}>
                    {gioiTinhLabel(ev.gioiTinh)}
                  </span>
                </div>
                <div>
                  <span className={styles.formBadge}>{hinhThucLabel(ev.hinhThucThi)}</span>
                </div>
                <div>{soNguoiLabel(ev) || <span className={styles.chuaDat}>—</span>}</div>
                <div>
                  {ev.thoiGianBaiGiay ? (
                    `${ev.thoiGianBaiGiay} giây`
                  ) : (
                    <span className={styles.chuaDat}>—</span>
                  )}
                </div>
                <EventActions event={ev} onEdit={onEdit} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

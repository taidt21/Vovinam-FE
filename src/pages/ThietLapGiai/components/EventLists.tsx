import { Pencil, Trash2 } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../ThietLapGiai.module.scss";
import { gioiTinhLabel, hinhThucLabel, groupByNhomTuoi, tenConLai } from "../eventLabels";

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
    <div className={styles.eventRowActions}>
      <button
        type="button"
        onClick={() => onEdit(event)}
        aria-label={`Sửa ${event.ten}`}
        disabled={event.daBocTham}
        title={
          event.daBocTham
            ? "Đã bốc thăm nên không sửa được. Reset bốc thăm trước nếu nội dung chưa thi."
            : "Chỉnh sửa"
        }
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(event)}
        aria-label={`Xóa ${event.ten}`}
        title="Xóa"
        className={styles.dangerBtn}
      >
        <Trash2 size={15} />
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
            <div>
              <span className={styles.ageEyebrow}>Nhóm tuổi</span>
              <h3>{formatEventNhomTuoi(nhomTuoi)}</h3>
            </div>
            <span className={styles.groupCount}>{ageEvents.length} nội dung</span>
          </div>

          <div className={styles.genderGroups}>
            {genderOrder.map((gender) => {
              const genderEvents = ageEvents
                .filter((ev) => ev.gioiTinh === gender)
                .sort((a, b) => (a.hangCan ?? 0) - (b.hangCan ?? 0));
              if (genderEvents.length === 0) return null;

              return (
                <div key={gender} className={styles.genderGroup}>
                  <div className={styles.genderGroupHeader}>
                    <span
                      className={`${styles.genderBadge} ${
                        gender === "nam"
                          ? styles.genderMale
                          : gender === "nu"
                            ? styles.genderFemale
                            : styles.genderMixed
                      }`}
                    >
                      {gioiTinhLabel(gender)}
                    </span>
                    <span>{genderEvents.length} hạng cân</span>
                  </div>

                  <div className={styles.weightGrid}>
                    {genderEvents.map((ev) => {
                      const conLai = tenConLai(
                        ev.ten,
                        ev.gioiTinh,
                        ev.hangCan,
                        ev.loaiHangCan,
                      );
                      const hangCanPrefix =
                        ev.loaiHangCan === "duoi"
                          ? "Dưới "
                          : ev.loaiHangCan === "tren"
                            ? "Trên "
                            : "";
                      return (
                        <article key={ev.id} className={styles.weightCard}>
                          <div className={styles.weightCardTop}>
                            <strong className={styles.weightValue}>
                              {ev.hangCan
                                ? `${hangCanPrefix}${ev.hangCan} kg`
                                : "Chưa đặt hạng cân"}
                            </strong>
                            <EventActions event={ev} onEdit={onEdit} onDelete={onDelete} />
                          </div>
                          {conLai && (
                            <p className={styles.weightEventName} title={ev.ten}>
                              {conLai}
                            </p>
                          )}
                        </article>
                      );
                    })}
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
            <div>
              <span className={styles.ageEyebrow}>Nhóm tuổi</span>
              <h3>{formatEventNhomTuoi(nhomTuoi)}</h3>
            </div>
            <span className={styles.groupCount}>{ageEvents.length} nội dung</span>
          </div>

          <div className={styles.quyenTable}>
            <div className={styles.quyenTableHead} aria-hidden="true">
              <span>Nội dung</span>
              <span>Giới tính</span>
              <span>Hình thức</span>
              <span>Thời gian</span>
              <span />
            </div>
            {ageEvents.map((ev) => (
              <div key={ev.id} className={styles.quyenRow}>
                <div className={styles.quyenNameCell}>
                  <strong>{ev.ten}</strong>
                </div>
                <div data-label="Giới tính">
                  <span
                    className={`${styles.genderBadge} ${
                      ev.gioiTinh === "nam"
                        ? styles.genderMale
                        : ev.gioiTinh === "nu"
                          ? styles.genderFemale
                          : styles.genderMixed
                    }`}
                  >
                    {gioiTinhLabel(ev.gioiTinh)}
                  </span>
                </div>
                <div data-label="Hình thức">
                  <span className={styles.formBadge}>{hinhThucLabel(ev.hinhThucThi)}</span>
                </div>
                <div className={styles.durationCell} data-label="Thời gian">
                  {ev.thoiGianBaiGiay ? `${ev.thoiGianBaiGiay} giây` : "—"}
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

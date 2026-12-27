import type { EventKind, GioiTinh } from "../../../types";
import Modal from "../../../components/Modal/Modal";
import { EVENT_NHOM_TUOI_OPTIONS, formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../ThietLapGiai.module.scss";
import type { EventCatalog } from "../hooks/useEventCatalog";

export default function EventEditor({ catalog }: { catalog: EventCatalog }) {
  const {
    setShowEventModal,
    editingEventId,
    submittingEvent,
    eventForm,
    setEventForm,
    submitEvent,
  } = catalog;
  return (
    <Modal
      title={editingEventId ? "Sửa nội dung" : "Thêm nội dung"}
      onClose={() => setShowEventModal(false)}
    >
      <form onSubmit={submitEvent} className={styles.modalForm}>
        <label className={styles.field}>
          <span>Tên nội dung</span>
          <input
            value={eventForm.ten}
            onChange={(e) => setEventForm({ ...eventForm, ten: e.target.value })}
            placeholder={
              eventForm.loai === "doi_khang"
                ? "VD: Đối kháng Nam - trên 39kg"
                : "VD: Long hổ quyền"
            }
            required
          />
          {eventForm.loai === "doi_khang" && (
            <span className={styles.fieldHint}>
              Hạng cân mở thì ghi "dưới" hoặc "trên" ngay trong tên, VD "Đối kháng Nam - dưới 30kg
              (trên 27kg)".
            </span>
          )}
        </label>
        <div className={styles.modalGrid}>
        <label className={styles.field}>
          <span>Loại</span>
          <select
            value={eventForm.loai}
            onChange={(e) =>
              setEventForm({
                ...eventForm,
                loai: e.target.value as EventKind,
                hangCan: e.target.value === "quyen" ? undefined : eventForm.hangCan,
                thoiGianBaiGiay:
                  e.target.value === "doi_khang" ? undefined : eventForm.thoiGianBaiGiay,
                hinhThucThi:
                  e.target.value === "doi_khang" ? "ca_nhan" : eventForm.hinhThucThi,
              })
            }
          >
            <option value="doi_khang">Đối kháng</option>
            <option value="quyen">Quyền</option>
          </select>
        </label>
        {eventForm.loai === "quyen" && (
          <label className={styles.field}>
            <span>Hình thức thi</span>
            <select
              value={eventForm.hinhThucThi ?? "ca_nhan"}
              onChange={(e) => {
                const v = e.target.value as "ca_nhan" | "doi";
                setEventForm({
                  ...eventForm,
                  hinhThucThi: v,
                  gioiTinh:
                    v === "ca_nhan" && eventForm.gioiTinh === "hon_hop"
                      ? "nam"
                      : eventForm.gioiTinh,
                });
              }}
            >
              <option value="ca_nhan">Cá nhân</option>
              <option value="doi">Đội</option>
            </select>
          </label>
        )}
        <label className={styles.field}>
          <span>Giới tính</span>
          <select
            value={eventForm.gioiTinh}
            onChange={(e) =>
              setEventForm({
                ...eventForm,
                gioiTinh: e.target.value as GioiTinh | "hon_hop",
              })
            }
          >
            <option value="nam">Nam</option>
            <option value="nu">Nữ</option>
            {eventForm.hinhThucThi === "doi" && (
              <option value="hon_hop">Hỗn hợp nam nữ</option>
            )}
          </select>
          {eventForm.hinhThucThi === "doi" && eventForm.gioiTinh === "hon_hop" && (
            <span className={styles.fieldHint}>
              Đội được phép có cả VĐV nam lẫn nữ cùng thi đấu chung 1 đội.
            </span>
          )}
        </label>
        <label className={styles.field}>
          <span>Nhóm tuổi</span>
          <select
            value={eventForm.nhomTuoi}
            onChange={(e) => {
              const v = e.target.value;
              setEventForm({
                ...eventForm,
                nhomTuoi: v === "hon_hop" ? "hon_hop" : Number(v),
              });
            }}
          >
            {EVENT_NHOM_TUOI_OPTIONS.map((nt) => (
              <option key={nt} value={nt}>
                {formatEventNhomTuoi(nt)}
              </option>
            ))}
          </select>
          {eventForm.nhomTuoi === "hon_hop" && (
            <span className={styles.fieldHint}>
              {eventForm.hinhThucThi === "doi"
                ? "Đội được phép có VĐV thuộc nhiều nhóm tuổi khác nhau cùng thi đấu chung 1 đội."
                : "Nội dung mở cho VĐV thuộc nhiều nhóm tuổi khác nhau cùng đăng ký."}
            </span>
          )}
        </label>
        {eventForm.loai === "doi_khang" && (
          <label className={styles.field}>
            <span>Hạng cân (kg)</span>
            <input
              type="number"
              min={1}
              value={eventForm.hangCan ?? ""}
              onChange={(e) =>
                setEventForm({
                  ...eventForm,
                  hangCan: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              required
            />
          </label>
        )}
        {eventForm.loai === "quyen" && (
          <label className={styles.field}>
            <span>Thời gian tham chiếu (giây)</span>
            <input
              type="number"
              min={1}
              value={eventForm.thoiGianBaiGiay ?? ""}
              onChange={(e) =>
                setEventForm({
                  ...eventForm,
                  thoiGianBaiGiay: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              placeholder="VD: 45"
            />
          </label>
        )}
        </div>
          <div className={styles.modalActions}>
            <button type="button" className={styles.btnGhost} onClick={() => setShowEventModal(false)}>
              Hủy
            </button>
            <button type="submit" className={styles.btnPrimary} disabled={submittingEvent}>
              {submittingEvent ? "Đang lưu..." : editingEventId ? "Lưu" : "Thêm"}
            </button>
          </div>
      </form>
    </Modal>
  );
}

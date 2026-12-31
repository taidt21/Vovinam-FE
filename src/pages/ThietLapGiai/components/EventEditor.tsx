import type { EventForm, EventKind, GioiTinh } from "../../../types";
import Modal from "../../../components/Modal/Modal";
import { soNguoiLabel } from "../../../lib/utils/eventLabels";
import { NHOM_TUOI_OPTIONS, formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../ThietLapGiai.module.scss";
import type { EventCatalog } from "../hooks/useEventCatalog";

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required,
}: {
  label: string;
  value?: number | null;
  onChange: (value: number | undefined) => void;
  placeholder?: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        type="number"
        min={required ? 1 : 0}
        max={9999}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}
        placeholder={placeholder}
        required={required}
      />
      {hint && <span className={styles.fieldHint}>{hint}</span>}
    </label>
  );
}

// Tên quyền giữ đúng như người dùng ghi. Tên đối kháng do máy chủ ghép từ giới tính và hạng cân.
export default function EventEditor({ catalog }: { catalog: EventCatalog }) {
  const {
    setShowEventModal,
    editingEventId,
    submittingEvent,
    eventForm: form,
    setEventForm,
    submitEvent,
  } = catalog;
  const doiKhang = form.loai === "doi_khang";
  const dongDoi = !doiKhang && form.hinhThucThi === "doi";

  // Dữ liệu cũ có thể còn đặt khoảng, VD 3–4 người. Khi đó để trống ô và nhắc nhập lại.
  const soNguoiCoDinh = form.soNguoiToiThieu === form.soNguoiToiDa;

  // Chỉ quyền đồng đội mới có giới tính và nhóm tuổi hỗn hợp.
  const doiLoai = (thayDoi: Partial<EventForm>) => {
    const next = { ...form, ...thayDoi };
    if (next.loai === "doi_khang") next.hinhThucThi = "ca_nhan";
    if (next.hinhThucThi !== "doi") {
      if (next.gioiTinh === "hon_hop") next.gioiTinh = "nam";
      if (next.nhomTuoi === "hon_hop") next.nhomTuoi = 1;
    }
    setEventForm(next);
  };
  const doi = (thayDoi: Partial<EventForm>) => setEventForm({ ...form, ...thayDoi });

  return (
    <Modal
      title={editingEventId ? "Sửa nội dung" : "Thêm nội dung"}
      onClose={() => setShowEventModal(false)}
    >
      <form onSubmit={submitEvent} className={styles.modalForm}>
        <div className={styles.modalGrid}>
          <label className={styles.field}>
            <span>Loại</span>
            <select
              value={form.loai}
              onChange={(e) => doiLoai({ loai: e.target.value as EventKind })}
            >
              <option value="doi_khang">Đối kháng</option>
              <option value="quyen">Quyền</option>
            </select>
          </label>
          {!doiKhang && (
            <label className={styles.field}>
              <span>Hình thức thi</span>
              <select
                value={form.hinhThucThi ?? "ca_nhan"}
                onChange={(e) => doiLoai({ hinhThucThi: e.target.value as "ca_nhan" | "doi" })}
              >
                <option value="ca_nhan">Cá nhân</option>
                <option value="doi">Đồng đội</option>
              </select>
            </label>
          )}
        </div>
        {!doiKhang && (
          <label className={styles.field}>
            <span>Tên nội dung</span>
            <input
              value={form.ten}
              onChange={(e) => doi({ ten: e.target.value })}
              placeholder="VD: Đơn luyện Long hổ quyền Nữ"
              required
            />
            <span className={styles.fieldHint}>
              Tên được giữ đúng như bạn ghi ở mọi nơi, kể cả khi in và gửi lên web.
            </span>
          </label>
        )}
        <div className={styles.modalGrid}>
          <label className={styles.field}>
            <span>Giới tính</span>
            <select
              value={form.gioiTinh}
              onChange={(e) => doi({ gioiTinh: e.target.value as GioiTinh | "hon_hop" })}
            >
              <option value="nam">Nam</option>
              <option value="nu">Nữ</option>
              {(dongDoi || form.gioiTinh === "hon_hop") && (
                <option value="hon_hop">Hỗn hợp nam nữ</option>
              )}
            </select>
          </label>
          <label className={styles.field}>
            <span>Nhóm tuổi</span>
            <select
              value={form.nhomTuoi}
              onChange={(e) =>
                doi({
                  nhomTuoi: e.target.value === "hon_hop" ? "hon_hop" : Number(e.target.value),
                })
              }
            >
              {NHOM_TUOI_OPTIONS.map((nt) => (
                <option key={nt} value={nt}>
                  {formatEventNhomTuoi(nt)}
                </option>
              ))}
              {(dongDoi || form.nhomTuoi === "hon_hop") && (
                <option value="hon_hop">Hỗn hợp mọi nhóm tuổi</option>
              )}
            </select>
          </label>

          {doiKhang && (
            <>
              <label className={styles.field}>
                <span>Kiểu hạng cân</span>
                <select
                  value={form.kieuHangCan}
                  onChange={(e) =>
                    doi({ kieuHangCan: e.target.value as EventForm["kieuHangCan"] })
                  }
                >
                  <option value="dung">Đúng số cân</option>
                  <option value="duoi">Dưới</option>
                  <option value="tren">Trên</option>
                </select>
              </label>
              <NumberField
                label="Hạng cân (kg)"
                value={form.hangCan}
                onChange={(hangCan) => doi({ hangCan })}
                required
              />
              {form.kieuHangCan === "duoi" && (
                <NumberField
                  label="Phải trên (kg)"
                  value={form.canTu}
                  onChange={(canTu) => doi({ canTu })}
                  hint="Không giới hạn thì để trống."
                />
              )}
            </>
          )}

          {dongDoi && (
            <NumberField
              label="Số người mỗi đội"
              value={soNguoiCoDinh ? form.soNguoiToiThieu : undefined}
              onChange={(soNguoi) => doi({ soNguoiToiThieu: soNguoi, soNguoiToiDa: soNguoi })}
              hint={
                soNguoiCoDinh
                  ? "Để trống là chưa đặt."
                  : `Đang đặt ${soNguoiLabel(form)}. Hãy nhập lại một số cố định.`
              }
            />
          )}
          {!doiKhang && (
            <NumberField
              label="Thời gian tham chiếu (giây)"
              value={form.thoiGianBaiGiay}
              onChange={(thoiGianBaiGiay) => doi({ thoiGianBaiGiay })}
              placeholder="0"
              hint="0 là không giới hạn."
            />
          )}
        </div>
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => setShowEventModal(false)}
          >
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

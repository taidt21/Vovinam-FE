import type { CompetitionEvent, GioiTinh } from "../../../types";
import { NHOM_TUOI_OPTIONS } from "../../../lib/utils/nhomTuoi";
import Modal from "../../../components/Modal/Modal";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../DoanVaVDV.module.scss";
import type { Team } from "../types";
import { acceptPhoto } from "../photos";
import { formatNhomTuoi } from "../hooks/useDirectory";
import { CURRENT_YEAR, type AthleteEditor } from "../hooks/useAthleteEditor";

export default function AthleteDialog({
  editor,
  teams,
  events,
}: {
  editor: AthleteEditor;
  teams: Team[];
  events: CompetitionEvent[];
}) {
  const {
    editingId,
    setShowAddAthlete,
    submittingAthlete,
    athleteForm,
    setAthleteForm,
    formPhoto,
    setFormPhoto,
    toggleEventIdInForm,
    submitAthlete,
  } = editor;
  return (
    <Modal
      title={editingId ? "Sửa VĐV" : "Thêm VĐV"}
      onClose={() => setShowAddAthlete(false)}
      size="lg"
    >
      <form onSubmit={submitAthlete} className={styles.modalForm}>
        <label className={styles.field}>
          <span>Họ tên</span>
          <input
            value={athleteForm.hoTen}
            onChange={(e) => setAthleteForm({ ...athleteForm, hoTen: e.target.value })}
            required
          />
        </label>
        <label className={styles.field}>
          <span>Năm sinh</span>
          <input
            type="number"
            min={1970}
            max={CURRENT_YEAR}
            value={athleteForm.namSinh}
            onChange={(e) =>
              setAthleteForm({
                ...athleteForm,
                namSinh: Number(e.target.value),
              })
            }
            required
          />
        </label>
        <label className={styles.field}>
          <span>Giới tính</span>
          <select
            value={athleteForm.gioiTinh}
            onChange={(e) =>
              setAthleteForm({
                ...athleteForm,
                gioiTinh: e.target.value as GioiTinh,
              })
            }
          >
            <option value="nam">Nam</option>
            <option value="nu">Nữ</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>Nhóm tuổi</span>
          <select
            value={athleteForm.nhomTuoi}
            onChange={(e) =>
              setAthleteForm({
                ...athleteForm,
                nhomTuoi: Number(e.target.value),
              })
            }
          >
            {NHOM_TUOI_OPTIONS.map((nt) => (
              <option key={nt} value={nt}>
                {formatNhomTuoi(nt)}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Ảnh VĐV (JPG, PNG, WebP · tối đa 5 MB)</span>
          <input
            type="file"
            accept={acceptPhoto}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              if (file && file.size > 5 * 1024 * 1024) {
                window.alert("Ảnh vượt quá 5 MB.");
                e.currentTarget.value = "";
                setFormPhoto(null);
              } else setFormPhoto(file ?? null);
            }}
          />
        </label>
        {editingId && athleteForm.anhDaiDien && !formPhoto && (
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => setAthleteForm((prev) => ({ ...prev, anhDaiDien: null }))}
          >
            Gỡ ảnh hiện tại khi lưu
          </button>
        )}
        <label className={styles.field}>
          <span>Đoàn</span>
          <select
            value={athleteForm.teamId}
            onChange={(e) => setAthleteForm({ ...athleteForm, teamId: e.target.value })}
            required
          >
            <option value="" disabled>
              Chọn đoàn
            </option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ten}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Nội dung đăng ký</span>
          <div className={styles.eventPicker}>
            {events.map((ev) => (
              <label key={ev.id} className={styles.eventCheckItem}>
                <input
                  type="checkbox"
                  checked={athleteForm.eventIds.includes(ev.id)}
                  disabled={ev.daBocTham}
                  onChange={() => toggleEventIdInForm(ev.id)}
                />
                <span>{ev.ten}</span>
                <span className={styles.eventCheckMeta}>
                  {formatEventNhomTuoi(ev.nhomTuoi)}
                  {ev.daBocTham && " · đã bốc thăm"}
                </span>
              </label>
            ))}
          </div>
        </label>
        <button type="submit" className={styles.btnPrimary} disabled={submittingAthlete}>
          {submittingAthlete ? "Đang lưu..." : editingId ? "Lưu" : "Thêm"}
        </button>
      </form>
    </Modal>
  );
}

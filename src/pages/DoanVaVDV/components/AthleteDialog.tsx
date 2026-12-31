import type { CompetitionEvent, GioiTinh } from "../../../types";
import { NHOM_TUOI_OPTIONS } from "../../../lib/utils/nhomTuoi";
import Modal from "../../../components/Modal/Modal";
import styles from "../DoanVaVDV.module.scss";
import type { Team } from "../types";
import EventPicker from "./EventPicker";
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
    toggleEventInForm,
    submitAthlete,
  } = editor;
  const khoaDoan = !!editingId && events.some(ev =>
    ev.daBocTham && ev.hinhThucThi === "doi" && athleteForm.eventIds.includes(ev.id),
  );
  return (
    <Modal
      title={editingId ? "Sửa VĐV" : "Thêm VĐV"}
      onClose={() => setShowAddAthlete(false)}
      size="lg"
    >
      <form onSubmit={submitAthlete} className={styles.modalForm}>
        <div className={styles.modalGrid}>
          <label className={styles.field}>
            <span>Họ tên</span>
            <input
              value={athleteForm.hoTen}
              onChange={(e) => setAthleteForm({ ...athleteForm, hoTen: e.target.value })}
              required
            />
          </label>
          <label className={styles.field}>
            <span>Đoàn</span>
            <select
              value={athleteForm.teamId}
              disabled={khoaDoan}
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
            {khoaDoan && <small>Đã bốc thăm nội dung đồng đội nên không thể chuyển đoàn.</small>}
          </label>
        </div>
        <div className={styles.modalGrid3}>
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
        </div>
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
        <EventPicker
          events={events}
          form={athleteForm}
          onToggle={(event) => toggleEventInForm(event, events)}
        />
        <div className={styles.modalActions}>
          <button type="button" className={styles.btnGhost} onClick={() => setShowAddAthlete(false)}>
            Hủy
          </button>
          <button type="submit" className={styles.btnPrimary} disabled={submittingAthlete}>
            {submittingAthlete ? "Đang lưu..." : editingId ? "Lưu" : "Thêm"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

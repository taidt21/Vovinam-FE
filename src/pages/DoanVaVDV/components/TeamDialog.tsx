import Modal from "../../../components/Modal/Modal";
import styles from "../DoanVaVDV.module.scss";
import { acceptPhoto } from "../photos";
import { type TeamEditor } from "../hooks/useTeamEditor";

export default function TeamDialog({ editor }: { editor: TeamEditor }) {
  const {
    setShowAddTeam,
    editingTeamId,
    teamNameInput,
    setTeamNameInput,
    submittingTeam,
    submitTeam,
    setFormPhoto,
  } = editor;
  return (
    <Modal
      title={editingTeamId ? "Sửa đoàn" : "Thêm đoàn"}
      onClose={() => setShowAddTeam(false)}
    >
      <form onSubmit={submitTeam} className={styles.modalForm}>
        <label className={styles.field}>
          <span>Tên đoàn</span>
          <input
            value={teamNameInput}
            onChange={(e) => setTeamNameInput(e.target.value)}
            autoFocus
            required
          />
        </label>
        <label className={styles.field}>
          <span>Logo đoàn (JPG, PNG, WebP · tối đa 5 MB)</span>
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
        <div className={styles.modalActions}>
          <button type="button" className={styles.btnGhost} onClick={() => setShowAddTeam(false)}>
            Hủy
          </button>
          <button type="submit" className={styles.btnPrimary} disabled={submittingTeam}>
            {submittingTeam ? "Đang lưu..." : editingTeamId ? "Lưu" : "Thêm"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

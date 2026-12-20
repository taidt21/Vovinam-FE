import { Plus, Pencil, Trash2, UsersRound } from "lucide-react";
import styles from "../DoanVaVDV.module.scss";
import type { Team } from "../types";
import { type Directory } from "../hooks/useDirectory";
import { type TeamEditor } from "../hooks/useTeamEditor";
import { type PhotoPicker } from "../hooks/usePhotoPicker";

export default function TeamList({
  teams,
  coQuyenSua,
  directory,
  editor,
  photoButton,
}: {
  teams: Team[];
  coQuyenSua: boolean;
  directory: Directory;
  editor: TeamEditor;
  photoButton: PhotoPicker["photoButton"];
}) {
  const { filterTeamId, toggleTeamFilter } = directory;
  const { openAddTeam, openEditTeam, deleteTeam } = editor;
  return (
    <section className={styles.teamsCard}>
      <div className={styles.teamsHeader}>
        <div>
          <div className={styles.sectionTitleRow}>
            <h2 className={styles.teamsTitle}>Đoàn tham dự</h2>
            <span className={styles.teamsCount}>{teams.length} đoàn</span>
          </div>
          <p className={styles.sectionNote}>
            Bấm vào một đoàn để lọc nhanh danh sách VĐV bên dưới.
          </p>
        </div>
        {coQuyenSua && (
          <button className={styles.btnGhost} onClick={openAddTeam}>
            <Plus size={16} /> Thêm đoàn
          </button>
        )}
      </div>

      <div className={styles.teamsList}>
        {teams.map((t) => (
          <div
            key={t.id}
            className={`${styles.teamChip} ${
              filterTeamId === t.id ? styles.teamChipActive : ""
            }`}
          >
            {photoButton(
              "teams",
              t.id,
              t.ten,
              <span className={styles.teamInitial} aria-hidden="true">
                {t.logoUrl ? (
                  <img className={styles.teamLogo} src={t.logoUrl} alt="" />
                ) : (
                  t.ten.trim().charAt(0).toUpperCase()
                )}
              </span>,
            )}
            <button
              type="button"
              className={styles.teamChipMain}
              onClick={() => toggleTeamFilter(t.id)}
              title="Bấm để lọc VĐV theo đoàn này"
            >
              <span className={styles.teamChipText}>
                <span className={styles.teamChipName}>{t.ten}</span>
                <span className={styles.teamChipCount}>{t.soVdv} VĐV</span>
              </span>
            </button>
            {coQuyenSua && (
              <div className={styles.teamChipActions}>
                <button
                  type="button"
                  className={styles.teamChipEdit}
                  onClick={() => openEditTeam(t)}
                  aria-label={`Sửa tên đoàn ${t.ten}`}
                  title="Sửa tên đoàn"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className={styles.teamChipDelete}
                  onClick={() => deleteTeam(t)}
                  aria-label={`Xóa đoàn ${t.ten}`}
                  title="Xóa đoàn"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}
          </div>
        ))}
        {teams.length === 0 && (
          <div className={styles.teamsEmpty}>
            <UsersRound size={22} />
            <span>Chưa có đoàn nào</span>
          </div>
        )}
      </div>
    </section>
  );
}

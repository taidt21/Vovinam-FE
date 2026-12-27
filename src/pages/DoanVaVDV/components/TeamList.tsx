import { useState } from "react";
import { Plus, Pencil, Search, Trash2 } from "lucide-react";
import { normalizeVi } from "../../../lib/utils/text";
import styles from "../DoanVaVDV.module.scss";
import type { Team } from "../types";
import { type Directory } from "../hooks/useDirectory";
import { type TeamEditor } from "../hooks/useTeamEditor";
import { type PhotoPicker } from "../hooks/usePhotoPicker";

export default function TeamList({
  teams,
  totalAthletes,
  coQuyenSua,
  directory,
  editor,
  photoButton,
}: {
  teams: Team[];
  totalAthletes: number;
  coQuyenSua: boolean;
  directory: Directory;
  editor: TeamEditor;
  photoButton: PhotoPicker["photoButton"];
}) {
  const { filterTeamId, setFilterTeamId, setPage, toggleTeamFilter } = directory;
  const { openAddTeam, openEditTeam, deleteTeam } = editor;
  const [search, setSearch] = useState("");
  const shown = teams.filter((t) => normalizeVi(t.ten).includes(normalizeVi(search)));

  return (
    <section className={styles.teamPanel}>
      <div className={styles.teamHead}>
        <h2 className={styles.cardTitle}>Đoàn</h2>
        {coQuyenSua && (
          <button type="button" className={styles.btnGhost} onClick={openAddTeam}>
            <Plus size={16} /> Thêm đoàn
          </button>
        )}
      </div>

      {teams.length > 8 && (
        <label className={`${styles.searchBox} ${styles.teamSearch}`}>
          <Search size={16} aria-hidden="true" />
          <input
            placeholder="Tìm đoàn..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Tìm đoàn"
          />
        </label>
      )}

      <div className={styles.teamRows}>
        <div
          className={`${styles.teamRow} ${filterTeamId === "all" ? styles.teamRowActive : ""}`}
        >
          <button
            type="button"
            className={styles.teamMain}
            aria-pressed={filterTeamId === "all"}
            onClick={() => {
              setFilterTeamId("all");
              setPage(1);
            }}
          >
            <strong>Tất cả đoàn</strong>
            <span>{totalAthletes} VĐV</span>
          </button>
        </div>
        {shown.map((t) => (
          <div
            key={t.id}
            className={`${styles.teamRow} ${filterTeamId === t.id ? styles.teamRowActive : ""}`}
          >
            {photoButton(
              "teams",
              t.id,
              t.ten,
              <span className={styles.teamLogo} aria-hidden="true">
                {t.logoUrl ? (
                  <img src={t.logoUrl} alt="" />
                ) : (
                  t.ten.trim().charAt(0).toUpperCase()
                )}
              </span>,
            )}
            <button
              type="button"
              className={styles.teamMain}
              aria-pressed={filterTeamId === t.id}
              onClick={() => toggleTeamFilter(t.id)}
              title={`Xem VĐV đoàn ${t.ten}`}
            >
              <strong>{t.ten}</strong>
              <span>{t.soVdv} VĐV</span>
            </button>
            {coQuyenSua && (
              <div className={styles.rowActions}>
                <button
                  type="button"
                  onClick={() => openEditTeam(t)}
                  aria-label={`Sửa đoàn ${t.ten}`}
                  title="Sửa đoàn"
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className={styles.dangerBtn}
                  onClick={() => deleteTeam(t)}
                  aria-label={`Xóa đoàn ${t.ten}`}
                  title="Xóa đoàn"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            )}
          </div>
        ))}
        {teams.length === 0 ? (
          <p className={styles.teamsEmpty}>Chưa có đoàn nào. Thêm từng đoàn hoặc nhập từ Excel.</p>
        ) : (
          shown.length === 0 && <p className={styles.teamsEmpty}>Không có đoàn phù hợp.</p>
        )}
      </div>
    </section>
  );
}

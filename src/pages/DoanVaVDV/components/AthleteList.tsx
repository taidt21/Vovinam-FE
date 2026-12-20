import { Search, Pencil, Trash2, X } from "lucide-react";
import AthleteAvatar from "../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../lib/utils/portrait";
import styles from "../DoanVaVDV.module.scss";
import type { Team } from "../types";
import { formatNhomTuoi, PAGE_SIZE, type Directory } from "../hooks/useDirectory";
import { type AthleteEditor } from "../hooks/useAthleteEditor";
import { type PhotoPicker } from "../hooks/usePhotoPicker";

export default function AthleteList({
  teams,
  coQuyenSua,
  directory,
  editor,
  photoButton,
}: {
  teams: Team[];
  coQuyenSua: boolean;
  directory: Directory;
  editor: AthleteEditor;
  photoButton: PhotoPicker["photoButton"];
}) {
  const {
    activeTeam,
    search,
    setSearch,
    filterTeamId,
    setFilterTeamId,
    page,
    setPage,
    teamName,
    eventName,
    filtered,
    totalPages,
    pageItems,
    toggleTeamFilter,
  } = directory;
  const { openEditAthlete, deleteAthlete } = editor;
  return (
    <section className={styles.athleteSection}>
      <div className={styles.athleteSectionHead}>
        <div>
          <div className={styles.sectionTitleRow}>
            <h2>Danh sách vận động viên</h2>
            <span className={styles.resultBadge}>{filtered.length} VĐV</span>
          </div>
          <p className={styles.sectionNote}>
            {activeTeam
              ? `Đang lọc theo đoàn ${activeTeam.ten}.`
              : "Tìm theo tên, năm sinh, đơn vị hoặc nội dung đăng ký."}
          </p>
        </div>
        {activeTeam && (
          <button
            type="button"
            className={styles.clearTeamBtn}
            onClick={() => {
              setFilterTeamId("all");
              setPage(1);
            }}
          >
            <X size={15} /> Bỏ lọc đoàn
          </button>
        )}
      </div>

      <div className={styles.filters}>
        <label className={styles.searchBox}>
          <Search size={18} />
          <input
            placeholder="Tìm VĐV, năm sinh, nhóm tuổi, đơn vị, nội dung..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Tìm vận động viên"
          />
          {search && (
            <button
              type="button"
              className={styles.searchClear}
              onClick={() => {
                setSearch("");
                setPage(1);
              }}
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X size={15} />
            </button>
          )}
        </label>
        <select
          className={styles.teamFilter}
          value={filterTeamId}
          onChange={(e) => {
            setFilterTeamId(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">Tất cả đoàn</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.ten}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.card}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Vận động viên</th>
                <th>Thông tin</th>
                <th>Đoàn</th>
                <th>Nội dung đăng ký</th>
                <th className={styles.actionHead}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div className={styles.athleteIdentity}>
                      {photoButton(
                        "athletes",
                        a.id,
                        a.hoTen,
                        <AthleteAvatar
                          name={a.hoTen}
                          photoUrl={a.anhDaiDien}
                          fallbackUrl={defaultPortrait(a.gioiTinh)}
                          size={72}
                        />,
                      )}
                      <div>
                        <strong className={styles.athleteName}>{a.hoTen}</strong>
                        <span className={styles.athleteYear}>Sinh năm {a.namSinh}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className={styles.metaBadges}>
                      <span
                        className={`${styles.metaBadge} ${
                          a.gioiTinh === "nam" ? styles.genderMale : styles.genderFemale
                        }`}
                      >
                        {a.gioiTinh === "nam" ? "Nam" : "Nữ"}
                      </span>
                      <span className={styles.metaBadge}>
                        Nhóm {formatNhomTuoi(a.nhomTuoi)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={styles.teamLink}
                      onClick={() => toggleTeamFilter(a.teamId)}
                      title="Lọc theo đoàn này"
                    >
                      {teamName(a.teamId)}
                    </button>
                  </td>
                  <td>
                    {a.eventIds.length > 0 ? (
                      <div className={styles.noiDungList}>
                        {a.eventIds.map((eid) => (
                          <span key={eid} className={styles.noiDungChip}>
                            {eventName(eid)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className={styles.noEvent}>Chưa đăng ký</span>
                    )}
                  </td>
                  <td className={styles.rowActions}>
                    {coQuyenSua ? (
                      <>
                        <button
                          className={styles.editAction}
                          onClick={() => openEditAthlete(a)}
                          title={`Sửa ${a.hoTen}`}
                        >
                          <Pencil size={15} />
                          <span>Sửa</span>
                        </button>
                        <button
                          onClick={() => deleteAthlete(a)}
                          className={styles.deleteAction}
                          title={`Xóa ${a.hoTen}`}
                        >
                          <Trash2 size={15} />
                          <span>Xóa</span>
                        </button>
                      </>
                    ) : (
                      <span className={styles.readOnlyText}>Chỉ xem</span>
                    )}
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    <div className={styles.emptyState}>
                      <Search size={24} />
                      <strong>Không có VĐV phù hợp</strong>
                      <span>Thử đổi từ khóa hoặc bỏ bộ lọc đoàn.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span>
            Hiển thị {pageItems.length ? (page - 1) * PAGE_SIZE + 1 : 0}–
            {(page - 1) * PAGE_SIZE + pageItems.length} của {filtered.length}
          </span>
          <div className={styles.pageBtns}>
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Trang trước"
            >
              ‹
            </button>
            <span>
              Trang <strong>{page}</strong> / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Trang sau"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

import { ChevronLeft, ChevronRight, Search, Pencil, Trash2, X } from "lucide-react";
import AthleteAvatar from "../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../lib/utils/portrait";
import styles from "../DoanVaVDV.module.scss";
import { formatNhomTuoi, PAGE_SIZE, type Directory } from "../hooks/useDirectory";
import { type AthleteEditor } from "../hooks/useAthleteEditor";
import { type PhotoPicker } from "../hooks/usePhotoPicker";

export default function AthleteList({
  coQuyenSua,
  directory,
  editor,
  photoButton,
}: {
  coQuyenSua: boolean;
  directory: Directory;
  editor: AthleteEditor;
  photoButton: PhotoPicker["photoButton"];
}) {
  const {
    activeTeam,
    search,
    setSearch,
    setFilterTeamId,
    page,
    setPage,
    teamName,
    eventsOf,
    filtered,
    totalPages,
    pageItems,
    toggleTeamFilter,
    chiChuaDangKy,
    toggleChuaDangKy,
  } = directory;
  const { openEditAthlete, deleteAthlete } = editor;
  const hasFilters = search !== "" || activeTeam || chiChuaDangKy;
  const clearFilters = () => {
    setSearch("");
    setFilterTeamId("all");
    if (chiChuaDangKy) toggleChuaDangKy();
    setPage(1);
  };

  return (
    <section className={styles.athletePanel}>
      <div className={styles.athleteHead}>
        <div className={styles.cardTitleRow}>
          <h2 className={styles.cardTitle}>{activeTeam ? activeTeam.ten : "Vận động viên"}</h2>
          <span className={styles.countBadge}>{filtered.length} VĐV</span>
          {chiChuaDangKy && <span className={styles.warnBadge}>Chưa đăng ký nội dung</span>}
        </div>
        {hasFilters && (
          <button type="button" className={styles.clearBtn} onClick={clearFilters}>
            <X size={15} /> Bỏ lọc
          </button>
        )}
      </div>

      <label className={styles.searchBox}>
        <Search size={17} aria-hidden="true" />
        <input
          placeholder="Tìm tên, năm sinh, đoàn, nội dung..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          aria-label="Tìm vận động viên"
        />
      </label>

      {pageItems.length === 0 ? (
        <div className={styles.emptyState}>
          <strong>{hasFilters ? "Không có VĐV phù hợp" : "Chưa có VĐV nào"}</strong>
          <span>
            {hasFilters
              ? "Thử đổi từ khóa hoặc bỏ lọc."
              : "Thêm từng VĐV hoặc nhập cả danh sách từ Excel."}
          </span>
        </div>
      ) : (
        <div className={styles.athleteTable}>
          <div className={styles.athleteTableHead} aria-hidden="true">
            <span>Họ tên</span>
            <span>Đoàn</span>
            <span>Nội dung đăng ký</span>
            <span />
          </div>
          {pageItems.map((a) => (
            <div key={a.id} className={styles.athleteRow}>
              <div className={styles.athleteIdentity}>
                {photoButton(
                  "athletes",
                  a.id,
                  a.hoTen,
                  <AthleteAvatar
                    name={a.hoTen}
                    photoUrl={a.anhDaiDien}
                    fallbackUrl={defaultPortrait(a.gioiTinh)}
                    size={56}
                  />,
                )}
                <div>
                  <strong>{a.hoTen}</strong>
                  <span>
                    <span className={a.gioiTinh === "nam" ? styles.genderMale : styles.genderFemale}>
                      {a.gioiTinh === "nam" ? "Nam" : "Nữ"}
                    </span>
                    {a.namSinh} · Nhóm {formatNhomTuoi(a.nhomTuoi)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={styles.teamLink}
                onClick={() => toggleTeamFilter(a.teamId)}
                title={activeTeam ? "Bỏ lọc đoàn này" : "Chỉ xem đoàn này"}
              >
                {teamName(a.teamId)}
              </button>
              <div className={styles.eventChips}>
                {a.eventIds.length > 0 ? (
                  eventsOf(a).map((ev) => <span key={ev.id}>{ev.tenNgan}</span>)
                ) : (
                  <span className={styles.warnBadge}>Chưa đăng ký</span>
                )}
                {eventsOf(a).filter((ev) => ev.loai === "doi_khang").length > 1 && (
                  <span className={styles.warnBadge}>Chỉ được 1 nội dung đối kháng</span>
                )}
              </div>
              {coQuyenSua && (
                <div className={styles.rowActions}>
                  <button
                    type="button"
                    onClick={() => openEditAthlete(a)}
                    aria-label={`Sửa ${a.hoTen}`}
                    title="Sửa"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => deleteAthlete(a)}
                    aria-label={`Xóa ${a.hoTen}`}
                    title="Xóa"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className={styles.pagination}>
          <span>
            {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + pageItems.length} trong{" "}
            {filtered.length} VĐV
          </span>
          <div>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              aria-label="Trang trước"
            >
              <ChevronLeft size={18} />
            </button>
            <span>
              Trang <strong>{page}</strong> / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              aria-label="Trang sau"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

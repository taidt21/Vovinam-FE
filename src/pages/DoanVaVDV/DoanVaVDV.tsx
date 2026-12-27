import { Plus, FileSpreadsheet, Printer } from "lucide-react";
import { laAdmin } from "../../lib/api/adminAuth";
import ImportExcelModal from "./components/ImportExcelModal";
import styles from "./DoanVaVDV.module.scss";
import { acceptPhoto } from "./photos";
import { useDirectory } from "./hooks/useDirectory";
import { useAthleteEditor } from "./hooks/useAthleteEditor";
import { useTeamEditor } from "./hooks/useTeamEditor";
import { usePhotoPicker } from "./hooks/usePhotoPicker";
import { useRegistrationData } from "./hooks/useRegistrationData";
import { useRegistrationImport } from "./hooks/useRegistrationImport";
import AthleteList from "./components/AthleteList";
import TeamList from "./components/TeamList";
import AthleteDialog from "./components/AthleteDialog";
import TeamDialog from "./components/TeamDialog";

export default function DoanVaVDV() {
  // Chỉ Admin được thêm/sửa/xoá — Bàn thư ký chỉ xem/tìm kiếm. Backend
  // cũng đã tự chặn (POST/PUT/DELETE các API đoàn & VĐV đều Admin-only),
  // đây chỉ để giao diện không hiện nút vô dụng.
  const coQuyenSua = laAdmin();

  const data = useRegistrationData();
  const { teams, athletes, events, loading, loadError, reloadTeamsAndAthletes } = data;
  const directory = useDirectory(athletes, teams, events);
  const teamEditor = useTeamEditor(reloadTeamsAndAthletes, directory);
  const athleteEditor = useAthleteEditor(reloadTeamsAndAthletes);
  const { openAddAthlete } = athleteEditor;
  const { uploading, picker, photoButton, changePhoto } = usePhotoPicker(
    coQuyenSua,
    directory.toggleTeamFilter,
    data,
  );
  const {
    showImportModal,
    setShowImportModal,
    imageWarnings,
    importing,
    handleImportConfirm,
  } = useRegistrationImport(reloadTeamsAndAthletes);

  const chuaDangKy = athletes.filter((a) => a.eventIds.length === 0).length;
  const totalRegistrations = athletes.reduce(
    (sum, athlete) => sum + athlete.eventIds.length,
    0,
  );

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>Đang tải dữ liệu...</div>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className={styles.page}>
        <p className={styles.errorBanner} role="alert">
          {loadError}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {coQuyenSua && (
        <input
          ref={picker}
          type="file"
          hidden
          accept={acceptPhoto}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            void changePhoto(file);
          }}
        />
      )}
      {uploading && <p className={styles.uploading} role="status">Đang tải ảnh lên…</p>}
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.pageEyebrow}>Quản lý lực lượng tham dự</span>
          <h1 className={styles.title}>Đoàn & vận động viên</h1>
          <p className={styles.pageSubtitle}>
            Đoàn tham dự, hồ sơ VĐV và nội dung đã đăng ký.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.btnGhost}
            onClick={() => window.open("/dashboard/in-the-vdv", "_blank")}
          >
            <Printer size={17} /> In thẻ VĐV
          </button>
          <button
            className={styles.btnGhost}
            onClick={() => window.open("/dashboard/in-the-can-bo-doan", "_blank")}
          >
            <Printer size={17} /> In thẻ Trưởng đoàn/HLV
          </button>
          {coQuyenSua && (
            <>
              <button
                type="button"
                className={styles.btnGhost}
                disabled={importing}
                onClick={() => setShowImportModal(true)}
              >
                <FileSpreadsheet size={17} />
                {importing ? "Đang nhập..." : "Nhập từ Excel"}
              </button>
              <button className={styles.btnPrimary} onClick={openAddAthlete}>
                <Plus size={17} /> Thêm VĐV
              </button>
            </>
          )}
        </div>
      </header>

      {imageWarnings.length > 0 && (
        <details open className={styles.imageWarnings}>
          <summary>
            Đã nhập dữ liệu · {imageWarnings.length} ảnh hoặc logo cần kiểm tra
          </summary>
          <p>
            Bạn có thể bổ sung ảnh sau. Đơn vị đã có logo sẽ giữ logo hiện tại nếu link mới bị
            lỗi.
          </p>
          <ul>
            {imageWarnings.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        </details>
      )}

      <section className={styles.summary} aria-label="Tổng quan">
        <div>
          <strong>{teams.length}</strong> đoàn tham dự
        </div>
        <div>
          <strong>{athletes.length}</strong> vận động viên
        </div>
        <div>
          <strong>{totalRegistrations}</strong> lượt đăng ký nội dung
        </div>
        <button
          type="button"
          className={chuaDangKy > 0 ? styles.summaryWarn : undefined}
          aria-pressed={directory.chiChuaDangKy}
          disabled={chuaDangKy === 0 && !directory.chiChuaDangKy}
          onClick={directory.toggleChuaDangKy}
          title="Bấm để lọc các VĐV này"
        >
          <strong>{chuaDangKy}</strong> VĐV chưa đăng ký nội dung
        </button>
      </section>

      <div className={styles.directory}>
        <div className={styles.directoryGrid}>
          <TeamList
            teams={teams}
            totalAthletes={athletes.length}
            coQuyenSua={coQuyenSua}
            directory={directory}
            editor={teamEditor}
            photoButton={photoButton}
          />
          <AthleteList
            coQuyenSua={coQuyenSua}
            directory={directory}
            editor={athleteEditor}
            photoButton={photoButton}
          />
        </div>
      </div>

      {teamEditor.showAddTeam && <TeamDialog editor={teamEditor} />}
      {athleteEditor.showAddAthlete && (
        <AthleteDialog editor={athleteEditor} teams={teams} events={events} />
      )}

      {showImportModal && (
        <ImportExcelModal
          existingTeamNames={teams.map((team) => team.ten)}
          events={events}
          existingAthletes={athletes.map((a) => ({
            hoTen: a.hoTen,
            namSinh: a.namSinh,
            donVi: teams.find((t) => t.id === a.teamId)?.ten ?? "",
          }))}
          importing={importing}
          onClose={() => !importing && setShowImportModal(false)}
          onConfirm={handleImportConfirm}
        />
      )}

      {importing && (
        <div className={styles.importingOverlay}>Đang nhập dữ liệu, vui lòng đợi...</div>
      )}
    </div>
  );
}

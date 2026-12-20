import {
  Plus,
  FileSpreadsheet,
  FileDown,
  UsersRound,
  UserRound,
  ClipboardList,
} from "lucide-react";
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

  const registeredAthletes = athletes.filter((a) => a.eventIds.length > 0).length;
  const totalRegistrations = athletes.reduce(
    (sum, athlete) => sum + athlete.eventIds.length,
    0,
  );

  if (loading) {
    return (
      <div className={styles.page}>
        <p className={styles.hint}>Đang tải dữ liệu...</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className={styles.page}>
        <p className={styles.hint}>{loadError}</p>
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
      {uploading && <p role="status">Đang tải ảnh lên…</p>}
      <header className={styles.pageHeader}>
        <div className={styles.pageIntro}>
          <span className={styles.pageEyebrow}>Quản lý lực lượng tham dự</span>
          <h1 className={styles.title}>Đoàn & vận động viên</h1>
          <p className={styles.pageSubtitle}>
            Theo dõi đoàn tham dự, hồ sơ VĐV và các nội dung đã đăng ký trong một màn hình.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.btnGhost}
            onClick={() => window.open("/dashboard/in-the-vdv", "_blank")}
          >
            <FileDown size={17} /> In thẻ VĐV
          </button>
          <button
            className={styles.btnGhost}
            onClick={() => window.open("/dashboard/in-the-can-bo-doan", "_blank")}
          >
            <FileDown size={17} /> In thẻ Trưởng đoàn/HLV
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
                {importing ? "Đang import..." : "Import Excel"}
              </button>
              <button className={styles.btnPrimary} onClick={openAddAthlete}>
                <Plus size={17} /> Thêm VĐV
              </button>
            </>
          )}
        </div>
      </header>

      {imageWarnings.length > 0 && (
        <details open>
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

      <section className={styles.summaryGrid} aria-label="Tổng quan">
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <UsersRound size={20} />
          </span>
          <div>
            <strong>{teams.length}</strong>
            <span>Đoàn tham dự</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <UserRound size={20} />
          </span>
          <div>
            <strong>{athletes.length}</strong>
            <span>Vận động viên</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <ClipboardList size={20} />
          </span>
          <div>
            <strong>{totalRegistrations}</strong>
            <span>Lượt đăng ký nội dung</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <span className={styles.summaryIcon}>
            <ClipboardList size={20} />
          </span>
          <div>
            <strong>{registeredAthletes}</strong>
            <span>VĐV đã có nội dung</span>
          </div>
        </div>
      </section>

      <TeamList
        teams={teams}
        coQuyenSua={coQuyenSua}
        directory={directory}
        editor={teamEditor}
        photoButton={photoButton}
      />
      <AthleteList
        teams={teams}
        coQuyenSua={coQuyenSua}
        directory={directory}
        editor={athleteEditor}
        photoButton={photoButton}
      />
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
        <div className={styles.importingOverlay}>Đang import, vui lòng đợi...</div>
      )}
    </div>
  );
}

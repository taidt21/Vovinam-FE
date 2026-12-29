import { useState } from "react";
import { Plus, FileSpreadsheet, Printer } from "lucide-react";
import { laAdmin } from "../../lib/api/adminAuth";
import { importRegistrationExcel } from "../../lib/api/registrationImportApi";
import { downloadRegistrationTemplate } from "../../lib/excel/importTemplates";
import ImportExcelDialog from "../../components/ImportExcelDialog/ImportExcelDialog";
import styles from "./DoanVaVDV.module.scss";
import { acceptPhoto } from "./photos";
import { useDirectory } from "./hooks/useDirectory";
import { useAthleteEditor } from "./hooks/useAthleteEditor";
import { useTeamEditor } from "./hooks/useTeamEditor";
import { usePhotoPicker } from "./hooks/usePhotoPicker";
import { useRegistrationData } from "./hooks/useRegistrationData";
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
  const [showImport, setShowImport] = useState(false);
  const [imageWarnings, setImageWarnings] = useState<string[]>([]);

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
                onClick={() => setShowImport(true)}
              >
                <FileSpreadsheet size={17} /> Nhập từ Excel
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
            Khi có internet, hãy nhập lại file này để lấy các ảnh còn thiếu. Ai đã có ảnh thì vẫn
            giữ ảnh cũ.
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

      {showImport && (
        <ImportExcelDialog
          title="Nhập nội dung thi, đoàn và VĐV từ Excel"
          huongDan="Trong trang quản trị web, mở Đăng ký giải đấu và bấm Tải Excel cho phần mềm. File đó có đủ nội dung thi, đơn vị, VĐV và cán bộ đoàn."
          taiFileMau={downloadRegistrationTemplate}
          hoiCapNhat
          nhap={importRegistrationExcel}
          onImported={(result) => {
            setImageWarnings(result.canhBaoAnh);
            return data.loadAll();
          }}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}

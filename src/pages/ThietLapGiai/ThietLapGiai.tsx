import { useState } from "react";
import ImportEventsExcelModal from "./components/ImportEventsExcelModal";
import BanThuKyAccountsSection from "./components/BanThuKyAccountsSection";
import TheVdvLogosSection from "./components/TheVdvLogosSection";
import styles from "./ThietLapGiai.module.scss";
import { useTournamentSettings } from "./hooks/useTournamentSettings";
import { useEventCatalog } from "./hooks/useEventCatalog";
import TournamentForm from "./components/TournamentForm";
import EventCatalogSection from "./components/EventCatalogSection";
import EventEditor from "./components/EventEditor";
import TournamentDataSection from "./components/TournamentDataSection";
import ResetAllDangerZone from "./components/ResetAllDangerZone";

export default function ThietLapGiai() {
  const [loadError, setLoadError] = useState<string | null>(null);

  const settings = useTournamentSettings(setLoadError);
  const catalog = useEventCatalog(setLoadError);
  const {
    events,
    showEventModal,
    showImportEventsModal,
    setShowImportEventsModal,
    importingEvents,
    handleImportEventsConfirm,
  } = catalog;

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <span className={styles.pageEyebrow}>Quản trị giải đấu</span>
          <h1 className={styles.title}>Thiết lập giải</h1>
          <p className={styles.pageSubtitle}>
            Cấu hình vận hành, luật thi đấu và danh mục nội dung trước khi mở đăng ký.
          </p>
        </div>
      </div>

      {loadError && <p className={styles.errorBanner}>{loadError}</p>}

      <TournamentForm settings={settings} />

      <BanThuKyAccountsSection soSan={settings.form.soSan} />

      <TheVdvLogosSection />

      <section className={styles.card}>
        <div className={styles.eventsHead}>
          <h2 className={styles.cardTitle}>Trọng tài</h2>
        </div>
        <p className={styles.hint}>
          Thêm/sửa/xoá trọng tài (họ tên, đơn vị, ảnh) và in thẻ trọng tài đều thực hiện ở
          trang riêng — gán trọng tài vào từng sân lúc vận hành giải thì làm ở tab "Trọng tài"
          bên Bàn thư ký như bình thường.
        </p>
        <button
          className={styles.publicScreenLink}
          onClick={() => window.open("/dashboard/in-the-trong-tai", "_blank")}
        >
          Quản lý & in thẻ trọng tài <span aria-hidden="true">↗</span>
        </button>
      </section>

      <EventCatalogSection catalog={catalog} />
      {showEventModal && <EventEditor catalog={catalog} />}

      <TournamentDataSection />

      <ResetAllDangerZone />

      {showImportEventsModal && (
        <ImportEventsExcelModal
          existingEvents={events}
          onClose={() => setShowImportEventsModal(false)}
          onConfirm={handleImportEventsConfirm}
        />
      )}
      {importingEvents && (
        <div className={styles.importingOverlay}>Đang import, vui lòng đợi...</div>
      )}
    </div>
  );
}

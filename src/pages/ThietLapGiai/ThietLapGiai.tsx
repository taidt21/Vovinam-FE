import { useState } from "react";
import { useSearchParams } from "react-router";
import { Database, IdCard, ListChecks, Trophy } from "lucide-react";
import ImportEventsExcelModal from "./components/ImportEventsExcelModal";
import BanThuKyAccountsSection from "./components/BanThuKyAccountsSection";
import TheVdvLogosSection from "./components/TheVdvLogosSection";
import RefereeCardSection from "./components/RefereeCardSection";
import styles from "./ThietLapGiai.module.scss";
import { useTournamentSettings } from "./hooks/useTournamentSettings";
import { useEventCatalog } from "./hooks/useEventCatalog";
import TournamentForm from "./components/TournamentForm";
import EventCatalogSection from "./components/EventCatalogSection";
import EventEditor from "./components/EventEditor";
import TournamentDataSection from "./components/TournamentDataSection";
import ResetAllDangerZone from "./components/ResetAllDangerZone";

const TABS = [
  { id: "giai", label: "Thông tin giải", icon: Trophy },
  { id: "noi-dung", label: "Nội dung thi", icon: ListChecks },
  { id: "tai-khoan", label: "Tài khoản & thẻ", icon: IdCard },
  { id: "du-lieu", label: "Dữ liệu", icon: Database },
] as const;

export default function ThietLapGiai() {
  // Tab nằm trên đường dẫn để tải lại trang vẫn đứng đúng chỗ.
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("muc"))?.id ?? "giai";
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
            Thông tin giải, luật thi, nội dung và tài khoản Bàn thư ký.
          </p>
        </div>
      </div>

      <div className={styles.sectionTabs} role="tablist" aria-label="Phần thiết lập">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === tab}
            className={`${styles.sectionTab} ${id === tab ? styles.sectionTabActive : ""}`}
            onClick={() => setParams({ muc: id }, { replace: true })}
          >
            <Icon size={17} aria-hidden="true" /> {label}
            {id === "giai" && settings.dirty && (
              <span className={styles.tabDot} title="Có thay đổi chưa lưu" />
            )}
          </button>
        ))}
      </div>

      {loadError && (
        <p className={styles.errorBanner} role="alert">
          {loadError}
        </p>
      )}

      <div className={styles.panel} role="tabpanel">
        {tab === "giai" && <TournamentForm settings={settings} />}

        {tab === "noi-dung" && <EventCatalogSection catalog={catalog} />}

        {tab === "tai-khoan" && (
          <>
            <BanThuKyAccountsSection soSan={settings.form.soSan} />
            <div className={styles.twoCards}>
              <TheVdvLogosSection />
              <RefereeCardSection />
            </div>
          </>
        )}

        {tab === "du-lieu" && (
          <>
            <TournamentDataSection />
            <ResetAllDangerZone />
          </>
        )}
      </div>

      {showEventModal && <EventEditor catalog={catalog} />}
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

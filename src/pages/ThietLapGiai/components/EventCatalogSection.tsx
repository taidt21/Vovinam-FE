import { Plus, FileSpreadsheet, Search, X } from "lucide-react";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../ThietLapGiai.module.scss";
import type { EventCatalog } from "../hooks/useEventCatalog";
import { DoiKhangEventList, QuyenEventList } from "./EventLists";

export default function EventCatalogSection({ catalog }: { catalog: EventCatalog }) {
  const {
    events,
    loadingEvents,
    setShowImportEventsModal,
    activeEventTab,
    setActiveEventTab,
    eventSearch,
    setEventSearch,
    nhomTuoiFilter,
    setNhomTuoiFilter,
    gioiTinhFilter,
    setGioiTinhFilter,
    openAddEvent,
    openEditEvent,
    deleteEvent,
    quyenEvents,
    doiKhangEvents,
    nhomTuoiFilters,
    activeEvents,
    filteredEvents,
    hasEventFilters,
    clearEventFilters,
  } = catalog;
  return (
    <section className={`${styles.card} ${styles.eventsCard}`}>
      <div className={styles.eventsHead}>
        <div>
          <div className={styles.eventsTitleRow}>
            <h2 className={styles.cardTitle}>Nội dung thi đấu</h2>
            <span className={styles.totalBadge}>{events.length} nội dung</span>
          </div>
          <p className={styles.eventsNote}>
            Quản lý nội dung, hạng cân và nhóm tuổi mà các đoàn được phép đăng ký. Đối kháng
            và Quyền được trình bày riêng để dễ kiểm tra.
          </p>
        </div>
        <div className={styles.eventsActions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => setShowImportEventsModal(true)}
          >
            <FileSpreadsheet size={16} /> Import Excel
          </button>
          <button type="button" className={styles.btnPrimary} onClick={openAddEvent}>
            <Plus size={16} />
            {activeEventTab === "doi_khang" ? "Thêm Đối kháng" : "Thêm Quyền"}
          </button>
        </div>
      </div>

      <div className={styles.eventTabs} role="tablist" aria-label="Loại nội dung">
        <button
          type="button"
          role="tab"
          aria-selected={activeEventTab === "doi_khang"}
          className={`${styles.eventTab} ${
            activeEventTab === "doi_khang" ? styles.eventTabActive : ""
          }`}
          onClick={() => setActiveEventTab("doi_khang")}
        >
          <span>Đối kháng</span>
          <strong>{doiKhangEvents.length}</strong>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeEventTab === "quyen"}
          className={`${styles.eventTab} ${
            activeEventTab === "quyen" ? styles.eventTabActive : ""
          }`}
          onClick={() => setActiveEventTab("quyen")}
        >
          <span>Quyền</span>
          <strong>{quyenEvents.length}</strong>
        </button>
      </div>

      <div className={styles.eventToolbar}>
        <label className={styles.searchBox}>
          <Search size={17} aria-hidden="true" />
          <input
            value={eventSearch}
            onChange={(e) => setEventSearch(e.target.value)}
            placeholder={
              activeEventTab === "doi_khang"
                ? "Tìm tên hoặc hạng cân..."
                : "Tìm tên bài quyền..."
            }
            aria-label="Tìm nội dung"
          />
        </label>

        <select
          className={styles.filterSelect}
          value={nhomTuoiFilter}
          onChange={(e) => setNhomTuoiFilter(e.target.value)}
          aria-label="Lọc theo nhóm tuổi"
        >
          <option value="all">Tất cả nhóm tuổi</option>
          {nhomTuoiFilters.map((nt) => (
            <option key={String(nt)} value={String(nt)}>
              {formatEventNhomTuoi(nt)}
            </option>
          ))}
        </select>

        <select
          className={styles.filterSelect}
          value={gioiTinhFilter}
          onChange={(e) => setGioiTinhFilter(e.target.value)}
          aria-label="Lọc theo giới tính"
        >
          <option value="all">Tất cả giới tính</option>
          <option value="nam">Nam</option>
          <option value="nu">Nữ</option>
          <option value="hon_hop">Hỗn hợp</option>
        </select>

        {hasEventFilters && (
          <button
            type="button"
            className={styles.clearFiltersBtn}
            onClick={clearEventFilters}
          >
            <X size={15} /> Xóa lọc
          </button>
        )}
      </div>

      <div className={styles.resultSummary}>
        <span>
          Hiển thị <strong>{filteredEvents.length}</strong> / {activeEvents.length} nội dung
        </span>
        {activeEventTab === "doi_khang" && activeEvents.length > 0 && (
          <span>Ưu tiên theo nhóm tuổi, giới tính và hạng cân</span>
        )}
        {activeEventTab === "quyen" && activeEvents.length > 0 && (
          <span>Danh sách gọn theo nhóm tuổi và tên bài</span>
        )}
      </div>

      {loadingEvents ? (
        <div className={styles.emptyState}>Đang tải danh sách nội dung...</div>
      ) : filteredEvents.length === 0 ? (
        <div className={styles.emptyState}>
          <strong>Không tìm thấy nội dung phù hợp</strong>
          <span>Thử đổi từ khóa hoặc bộ lọc đang chọn.</span>
          {hasEventFilters && (
            <button type="button" className={styles.btnGhost} onClick={clearEventFilters}>
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : activeEventTab === "doi_khang" ? (
        <DoiKhangEventList
          events={filteredEvents}
          onEdit={openEditEvent}
          onDelete={deleteEvent}
        />
      ) : (
        <QuyenEventList
          events={filteredEvents}
          onEdit={openEditEvent}
          onDelete={deleteEvent}
        />
      )}
    </section>
  );
}

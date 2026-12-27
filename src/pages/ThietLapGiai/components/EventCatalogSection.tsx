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
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <div className={styles.cardTitleRow}>
            <h2 className={styles.cardTitle}>Nội dung thi đấu</h2>
            <span className={styles.countBadge}>{events.length} nội dung</span>
          </div>
          <p className={styles.hint}>
            Danh sách nội dung các đoàn được đăng ký. Đã bốc thăm thì không sửa được.
          </p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => setShowImportEventsModal(true)}
          >
            <FileSpreadsheet size={16} /> Nhập từ Excel
          </button>
          <button type="button" className={styles.btnPrimary} onClick={openAddEvent}>
            <Plus size={16} />
            {activeEventTab === "doi_khang" ? "Thêm Đối kháng" : "Thêm Quyền"}
          </button>
        </div>
      </div>

      <div className={styles.eventToolbar}>
        <div className={styles.eventTabs} role="tablist" aria-label="Loại nội dung">
          {(
            [
              ["doi_khang", "Đối kháng", doiKhangEvents.length],
              ["quyen", "Quyền", quyenEvents.length],
            ] as const
          ).map(([loai, label, count]) => (
            <button
              key={loai}
              type="button"
              role="tab"
              aria-selected={activeEventTab === loai}
              className={`${styles.eventTab} ${
                activeEventTab === loai ? styles.eventTabActive : ""
              }`}
              onClick={() => setActiveEventTab(loai)}
            >
              {label} <strong>{count}</strong>
            </button>
          ))}
        </div>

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
      </div>

      <div className={styles.resultSummary}>
        <span>
          Hiển thị <strong>{filteredEvents.length}</strong> / {activeEvents.length} nội dung
        </span>
        {hasEventFilters && (
          <button type="button" onClick={clearEventFilters}>
            <X size={15} /> Xóa lọc
          </button>
        )}
      </div>

      {loadingEvents ? (
        <div className={styles.emptyState}>Đang tải danh sách nội dung...</div>
      ) : filteredEvents.length === 0 ? (
        <div className={styles.emptyState}>
          {activeEvents.length === 0 ? (
            <>
              <strong>
                Chưa có nội dung {activeEventTab === "doi_khang" ? "Đối kháng" : "Quyền"} nào
              </strong>
              <span>Thêm từng nội dung hoặc nhập cả danh sách từ Excel.</span>
            </>
          ) : (
            <>
              <strong>Không tìm thấy nội dung phù hợp</strong>
              <span>Thử đổi từ khóa hoặc bộ lọc đang chọn.</span>
            </>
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

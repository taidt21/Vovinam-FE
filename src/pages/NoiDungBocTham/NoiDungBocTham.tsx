import { useRef } from "react";
import { FileDown } from "lucide-react";
import FullscreenButton from "../../components/FullscreenButton/FullscreenButton";
import styles from "./NoiDungBocTham.module.scss";
import EventDetail from "./components/EventDetail";
import EventPanel from "./components/EventPanel";
import { useDraw } from "./useDraw";

const TABS = [
  { loai: "quyen", ten: "Quyền" },
  { loai: "doi_khang", ten: "Đối kháng" },
] as const;

const FILE_PDF = [
  { duongDan: "/dashboard/in-lich-thi-dau-quyen", ten: "Lịch thi đấu quyền" },
  { duongDan: "/dashboard/in-lich-thi-dau-doi-khang", ten: "Lịch thi đấu đối kháng" },
  { duongDan: "/dashboard/in-so-do-doi-khang", ten: "Sơ đồ đối kháng" },
];

export default function NoiDungBocTham() {
  const draw = useDraw();
  const { events, drawnIds, tab, setTab, eventsInTab, selected } = draw;
  const detailRef = useRef<HTMLElement>(null);

  if (draw.loading) {
    return (
      <div className={styles.page}>
        <div className={styles.emptyState}>Đang tải dữ liệu...</div>
      </div>
    );
  }
  if (draw.loadError) {
    return (
      <div className={styles.page}>
        <p className={styles.errorBanner} role="alert">
          {draw.loadError}
        </p>
      </div>
    );
  }

  // Số trận đối kháng cộng số lượt thi quyền đã bốc thăm trên toàn giải.
  const tongSoTran = [
    draw.bracketsByEvent,
    draw.orderByEvent,
    draw.squadOrderByEvent,
  ].reduce((sum, byEvent) => sum + Object.values(byEvent).flat().length, 0);

  const chonNoiDung = (id: string) => {
    draw.setSelectedId(id);
    // Màn hẹp xếp chi tiết bên dưới danh sách: cuộn xuống để thấy ngay.
    const detail = detailRef.current;
    if (detail && detail.getBoundingClientRect().top > window.innerHeight / 2) {
      detail.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.pageEyebrow}>Quản lý nội dung thi đấu</span>
          <h1 className={styles.pageTitle}>Nội dung & bốc thăm</h1>
          <p className={styles.pageSubtitle}>
            Kiểm tra đăng ký, bốc thăm đối kháng và xếp thứ tự thi quyền.
          </p>
        </div>
        <div className={styles.exports} role="group" aria-label="Xuất PDF">
          <span>Xuất PDF</span>
          <div>
            {FILE_PDF.map(({ duongDan, ten }) => (
              <button
                key={duongDan}
                type="button"
                className={styles.btnGhost}
                onClick={() => window.open(duongDan, "_blank")}
              >
                <FileDown size={16} /> {ten}
              </button>
            ))}
            <FullscreenButton />
          </div>
        </div>
      </header>

      <div className={styles.tabsRow}>
        <div className={styles.tabs} role="tablist" aria-label="Loại nội dung">
          {TABS.map(({ loai, ten }) => {
            const list = events.filter((ev) => ev.loai === loai);
            return (
              <button
                key={loai}
                type="button"
                role="tab"
                aria-selected={loai === tab}
                className={loai === tab ? styles.tabActive : styles.tab}
                onClick={() => setTab(loai)}
              >
                {ten}
                <small>
                  <span>đã bốc </span>
                  {list.filter((ev) => drawnIds.has(ev.id)).length}/{list.length}
                </small>
              </button>
            );
          })}
        </div>
        <span className={styles.total}>
          Tổng số trận: <strong>{tongSoTran}</strong>
        </span>
      </div>

      <div className={styles.workspace}>
        <div className={styles.workspaceGrid}>
          <EventPanel
            key={tab}
            events={eventsInTab}
            selectedId={selected?.id}
            drawnIds={drawnIds}
            soDangKy={draw.soDangKy}
            onSelect={chonNoiDung}
          />
          <section ref={detailRef} className={styles.detail} aria-label="Chi tiết nội dung">
            {selected ? (
              <EventDetail draw={draw} />
            ) : (
              <p className={styles.emptyState}>
                Chưa có nội dung nào. Hãy nhập file Excel từ web ở trang Đoàn & vận động viên.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

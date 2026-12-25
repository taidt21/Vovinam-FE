import { CheckCircle2, FileDown } from "lucide-react";
import BracketView from "../../components/BracketView/BracketView";
import { formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import styles from "./NoiDungBocTham.module.scss";
import FullscreenButton from "../../components/FullscreenButton/FullscreenButton";
import { isEventDrawn } from "./participants";
import PeopleTable from "./components/PeopleTable";
import BocThamButton from "./components/BocThamButton";
import { useDraw } from "./useDraw";

const LOAI_LABEL = {
  quyen: "Quyền",
  doi_khang: "Đối kháng",
} as const;

export default function NoiDungBocTham() {
  const {
    teams,
    tab,
    setTab,
    setSelectedId,
    bracketsByEvent,
    orderByEvent,
    squadOrderByEvent,
    savingDraw,
    resettingEventId,
    eventsInTab,
    selected,
    nhomTuoiLabel,
    athletesOfSelected,
    squadMembers,
    squadTeamOf,
    bracket,
    order,
    squadsOfSelected,
    squadOrder,
    isTeamEvent,
    soByMatchId,
    handleBocTham,
    handleBocThamQuyen,
    handleBocThamSquads,
    handleResetBocTham,
    loading,
    loadError,
  } = useDraw();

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

  // Tổng số trận đối kháng (đã bốc thăm) + lượt thi quyền (cá nhân + đội,
  // đã xếp thứ tự) trên toàn giải — thay cho tab "Lịch thi đấu tổng" đã
  // bỏ, chỉ còn đúng 1 con số tổng quan, không cần rời trang xem chi
  // tiết (đã có 2 nút xuất PDF riêng cho việc đó).
  const tongSoTran =
    Object.values(bracketsByEvent).flat().length +
    Object.values(orderByEvent).flat().length +
    Object.values(squadOrderByEvent).flat().length;

  return (
    <div className={styles.page}>
      <FullscreenButton />
      <header className={styles.pageHeader}>
        <div className={styles.pageIntro}>
          <span className={styles.pageEyebrow}>Quản lý nội dung thi đấu</span>
          <h1 className={styles.pageTitle}>Nội dung & bốc thăm</h1>
          <p className={styles.pageSubtitle}>
            Kiểm tra danh sách đăng ký, bốc thăm đối kháng và xếp thứ tự thi quyền theo từng
            nội dung.
          </p>
        </div>
      </header>

      <div className={styles.tabsBar}>
        <div className={styles.tabsGroup}>
          {(["quyen", "doi_khang"] as const).map((t) => (
            <button
              key={t}
              className={t === tab ? styles.tabActive : styles.tab}
              onClick={() => setTab(t)}
            >
              {LOAI_LABEL[t]}
            </button>
          ))}
        </div>
        <span className={styles.tongSoTran}>Tổng số trận: {tongSoTran}</span>
      </div>

      <div className={styles.exportBar}>
        <button
          className={styles.exportBtn}
          onClick={() => window.open("/dashboard/in-lich-thi-dau-quyen", "_blank")}
        >
          <FileDown size={14} /> Xuất lịch thi đấu quyền (PDF)
        </button>
        <button
          className={styles.exportBtn}
          onClick={() => window.open("/dashboard/in-lich-thi-dau-doi-khang", "_blank")}
        >
          <FileDown size={14} /> Xuất lịch thi đấu đối kháng (PDF)
        </button>
        <button
          className={styles.exportBtn}
          onClick={() => window.open("/dashboard/in-so-do-doi-khang", "_blank")}
        >
          <FileDown size={14} /> Xuất sơ đồ đối kháng (PDF)
        </button>
      </div>

      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <div className={styles.eventList}>
            {eventsInTab.map((ev) => {
              const drawn = isEventDrawn(
                ev,
                bracketsByEvent,
                orderByEvent,
                squadOrderByEvent,
              );
              return (
                <button
                  key={ev.id}
                  className={
                    ev.id === selected?.id
                      ? styles.eventItemActive
                      : drawn
                        ? styles.eventItemDrawn
                        : styles.eventItem
                  }
                  onClick={() => setSelectedId(ev.id)}
                >
                  <span className={styles.eventName}>
                    {ev.ten}
                    {drawn && <CheckCircle2 size={13} className={styles.drawnIcon} />}
                  </span>
                  <span className={styles.eventMeta}>{formatEventNhomTuoi(ev.nhomTuoi)}</span>
                </button>
              );
            })}
            {eventsInTab.length === 0 && (
              <p className={styles.emptyList}>Chưa có nội dung nào</p>
            )}
          </div>
        </aside>

        <section className={styles.main}>
          {!selected ? (
            <p>Chọn 1 nội dung ở danh sách bên trái.</p>
          ) : (
            <>
              <h1 className={styles.title}>
                {selected.ten} |{" "}
                <small>
                  {nhomTuoiLabel === "Hỗn hợp"
                    ? `Nhóm tuổi: ${nhomTuoiLabel}`
                    : nhomTuoiLabel}
                </small>
              </h1>

              <section className={styles.registeredSection}>
                <h2 className={styles.registeredTitle}>
                  {isTeamEvent ? "Danh sách đội đăng ký" : "Danh sách đăng ký"}{" "}
                  <span>
                    {isTeamEvent
                      ? `(${squadsOfSelected.length} đội)`
                      : `(${athletesOfSelected.length} người)`}
                  </span>
                </h2>
                {isTeamEvent ? (
                  squadsOfSelected.length > 0 ? (
                    <PeopleTable
                      isTeam
                      individuals={[]}
                      squads={squadsOfSelected}
                      squadMembers={squadMembers}
                      squadTeamOf={squadTeamOf}
                      teams={teams}
                    />
                  ) : (
                    <p className={styles.hint}>Chưa có đội đăng ký nội dung này</p>
                  )
                ) : athletesOfSelected.length > 0 ? (
                  <PeopleTable
                    isTeam={false}
                    individuals={athletesOfSelected}
                    squads={[]}
                    squadMembers={squadMembers}
                    squadTeamOf={squadTeamOf}
                    teams={teams}
                  />
                ) : (
                  <p className={styles.hint}>Chưa có VĐV đăng ký nội dung này</p>
                )}
              </section>

              {selected.loai === "doi_khang" ? (
                <>
                  <BocThamButton
                    onClick={handleBocTham}
                    onReset={handleResetBocTham}
                    count={athletesOfSelected.length}
                    hasResult={!!bracket}
                    itemLabel="VĐV đăng ký"
                    busy={savingDraw || resettingEventId !== null}
                    resetting={resettingEventId === selected.id}
                    started={selected.daThi}
                  />
                  <BracketView
                    matches={bracket ?? []}
                    athletes={athletesOfSelected}
                    teams={teams}
                    soByMatchId={soByMatchId}
                  />
                </>
              ) : isTeamEvent ? (
                <>
                  <BocThamButton
                    onClick={handleBocThamSquads}
                    onReset={handleResetBocTham}
                    count={squadsOfSelected.length}
                    hasResult={!!squadOrder}
                    itemLabel="đội"
                    busy={savingDraw || resettingEventId !== null}
                    resetting={resettingEventId === selected.id}
                    started={selected.daThi}
                  />
                  {squadOrder && (
                    <div className={styles.registeredSection}>
                      <h2 className={styles.registeredTitle}>Thứ tự thi diễn</h2>
                      <PeopleTable
                        isTeam
                        individuals={[]}
                        squads={squadOrder}
                        squadMembers={squadMembers}
                        squadTeamOf={squadTeamOf}
                        teams={teams}
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <BocThamButton
                    onClick={handleBocThamQuyen}
                    onReset={handleResetBocTham}
                    count={athletesOfSelected.length}
                    hasResult={!!order}
                    itemLabel="VĐV đăng ký"
                    busy={savingDraw || resettingEventId !== null}
                    resetting={resettingEventId === selected.id}
                    started={selected.daThi}
                  />
                  {order && (
                    <div className={styles.registeredSection}>
                      <h2 className={styles.registeredTitle}>Thứ tự thi diễn</h2>
                      <PeopleTable
                        isTeam={false}
                        individuals={order}
                        squads={[]}
                        squadMembers={squadMembers}
                        squadTeamOf={squadTeamOf}
                        teams={teams}
                      />
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

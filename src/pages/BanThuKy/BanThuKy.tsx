/** @format */

import { useEffect, useRef, useState } from "react";
import { MonitorUp, MonitorX } from "lucide-react";
import type { Match } from "../../types";
import type { LiveMatchState } from "../../types/live";
import type { MatchLogEntry } from "../../lib/realtime/pressLightClient";
import { isLastMatch, type NumberedMatch } from "../../lib/domain/bracket";
import { fetchMatchReview } from "../../lib/api/matchesApi";
import { getMatchSnapshot, subscribeMatchState } from "../../lib/realtime/liveMatchStore";
import { getQuyenSnapshot, subscribeQuyenState } from "../../lib/realtime/liveQuyenStore";
import { TABS, type TabId } from "./helpers";
import DoiKhangScheduleTab from "./tabs/DoiKhangScheduleTab";
import QuyenScheduleTab from "./tabs/QuyenScheduleTab";
import DieuHanhDoiKhangTab from "./tabs/DieuHanhDoiKhangTab";
import XemLaiDoiKhangTab from "./tabs/XemLaiDoiKhangTab";
import DieuHanhQuyenTab from "./tabs/DieuHanhQuyenTab";
import TrongTaiTab from "./tabs/TrongTaiTab";
import EventSummaryView from "../../components/EventSummary/EventSummaryView";
import styles from "./BanThuKy.module.scss";
import FullscreenButton from "../../components/FullscreenButton/FullscreenButton";
import { useCompetitionData } from "./hooks/useCompetitionData";
import { useActiveCourt } from "./hooks/useActiveCourt";
import { useCombatSchedule } from "./hooks/useCombatSchedule";
import { useQuyenSchedule } from "./hooks/useQuyenSchedule";
import { usePublicScreen } from "./hooks/usePublicScreen";
import { createEventSummaryActions } from "./eventSummaryActions";

export default function BanThuKy() {
  const [tab, setTab] = useState<TabId>("lich_dk");
  // "Xem lại trận đã kết thúc" — có giá trị thì tab "dieu_hanh_dk" hiện
  // đúng trận NÀY ở chế độ chỉ đọc (XemLaiDoiKhangTab) thay vì trận
  // đang sống thật của sân (DieuHanhDoiKhangTab bình thường). null thì
  // tab đó về lại đúng hành vi cũ, không có gì thay đổi.
  const [reviewMatch, setReviewMatch] = useState<{
    match: Match;
    eventTen: string;
    so?: number;
    matchState: LiveMatchState;
    log: MatchLogEntry[];
  } | null>(null);

  const data = useCompetitionData();
  const court = useActiveCourt();
  const { currentCourtId, courts, eventSummary } = court;
  const combat = useCombatSchedule(data, court, tab, setTab);
  const { activeOnMyCourt, activeEvent } = combat;
  const quyenSchedule = useQuyenSchedule(data, court, tab, setTab);
  const summary = createEventSummaryActions(
    data,
    currentCourtId,
    combat.finishMatch,
    quyenSchedule.quyenNumbered,
  );
  const publicScreen = usePublicScreen(currentCourtId);

  // Máy chủ khởi động lại thì trang này tự tải lại. Mở thẳng tab điều hành để thư ký
  // thấy ngay trận đang tạm dừng và nút Tiếp tục. Mỗi sân chỉ tự chuyển một lần.
  const openedAfterRestart = useRef(new Set<string>());
  useEffect(() => {
    if (!currentCourtId) return;
    const open = (stopped: boolean | undefined, target: TabId) => {
      if (!stopped || openedAfterRestart.current.has(currentCourtId)) return;
      openedAfterRestart.current.add(currentCourtId);
      setTab(target);
    };
    open(getMatchSnapshot(currentCourtId)?.dungDoMayChu, "dieu_hanh_dk");
    open(getQuyenSnapshot(currentCourtId)?.dungDoMayChu, "dieu_hanh_quyen");
    const stopMatch = subscribeMatchState(currentCourtId, (state) =>
      open(state?.dungDoMayChu, "dieu_hanh_dk"));
    const stopQuyen = subscribeQuyenState(currentCourtId, (state) =>
      open(state?.dungDoMayChu, "dieu_hanh_quyen"));
    return () => {
      stopMatch();
      stopQuyen();
    };
  }, [currentCourtId]);

  // Bấm tab điều hành = xin xác nhận NGAY tại đây nếu có xung đột — Huỷ
  // phải chặn được thật (không đổi tab, không báo tín hiệu gì), nên việc
  // hỏi phải xảy ra TRƯỚC khi tab đổi, không phải sau.
  //
  // Chuyển sang BẤT KỲ tab nào khác (kể cả quay lại "dieu_hanh_dk" từ 1
  // tab khác) mà CHƯA bấm "Quay lại" trong màn xem lại — tự động thoát
  // luôn khỏi chế độ xem lại, đúng yêu cầu "không bấm Quay lại thì
  // chuyển tab sẽ tự trả lại điều hành đối kháng trống/nhường chỗ cho
  // trận khác". Chỉ bỏ qua khi bấm LẠI đúng tab đang đứng (id === tab)
  // — không có gì để "chuyển" trong trường hợp đó.
  const handleTabClick = (id: TabId) => {
    if (id !== tab) setReviewMatch(null);
    if (id === "dieu_hanh_dk" || id === "dieu_hanh_quyen") {
      if (
        !court.chuyenActiveMode(
          currentCourtId,
          id === "dieu_hanh_dk" ? "doi_khang" : "quyen",
        )
      )
        return;
    }
    setTab(id);
  };

  // "Xem lại trận đã kết thúc" — bắt buộc CẢ 2 bên (đối kháng lẫn
  // quyền) của sân hiện tại đều đang TRỐNG mới cho xem — y hệt lý do ở
  // khi chuyển chế độ. Màn xem lại sẽ chiếm đúng chỗ hiển thị
  // của tab "Điều hành đối kháng", không nên chen ngang lúc sân đó đang
  // thật sự có việc (đang thi/đang chờ 1 trận hoặc lượt khác).
  const openReview = async (item: NumberedMatch) => {
    if (getMatchSnapshot(currentCourtId) !== null) {
      window.alert(
        `${courtName} đang còn lượt đối kháng chưa xong. Bấm "Bỏ, cho sân nghỉ" ngay tại tab Điều hành đối kháng, hoặc đợi lượt đó tự kết thúc, rồi mới xem lại được.`,
      );
      return;
    }
    if (getQuyenSnapshot(currentCourtId) !== null) {
      window.alert(
        `${courtName} đang còn lượt quyền chưa xong. Bấm "Bỏ, cho sân nghỉ" ngay tại tab Điều hành quyền, hoặc đợi lượt đó tự kết thúc, rồi mới xem lại được.`,
      );
      return;
    }

    try {
      const review = await fetchMatchReview(item.match.id);
      if (!review.matchState) {
        window.alert(
          "Không tìm thấy dữ liệu chi tiết của trận này để xem lại — có thể trận này diễn ra từ trước khi có tính năng này, hoặc dữ liệu đã bị dọn.",
        );
        return;
      }
      setReviewMatch({
        match: item.match,
        eventTen: item.event.tenDayDu,
        so: item.so,
        matchState: review.matchState,
        log: review.log,
      });
      setTab("dieu_hanh_dk");
    } catch {
      window.alert(
        "Không tải được dữ liệu xem lại — kiểm tra backend đã chạy chưa. Thử lại.",
      );
    }
  };

  if (
    data.loading ||
    court.loadingCourts ||
    data.requiredData.includes("loading")
  )
    return (
      <div className={styles.page}>
        <div className={styles.noMatch}>Đang tải dữ liệu...</div>
      </div>
    );
  if (data.loadError || data.requiredData.includes("error"))
    return (
      <div className={styles.page}>
        <p className={styles.errorBanner} role="alert">
          {data.loadError ?? "Chưa tải được dữ liệu thi đấu. Đang thử lại..."}
        </p>
      </div>
    );

  if (!currentCourtId)
    return (
      <div className={styles.page}>
        <header className={styles.topbar}>
          <div className={styles.topbarIdentity}>
            <span className={styles.pageEyebrow}>Điều hành thi đấu</span>
            <h1 className={styles.title}>Bàn thư ký</h1>
          </div>
        </header>
        <section className={styles.courtPicker}>
          <h2>Chọn sân cần điều hành</h2>
          <p>Trang này sẽ nhớ sân khi tải lại.</p>
          <div>
            {courts.map((c) => (
              <button
                key={c.id}
                type="button"
                className={styles.btnGhost}
                onClick={() => court.setCurrentCourtId(c.id)}>
                {c.ten}
              </button>
            ))}
          </div>
        </section>
      </div>
    );

  const courtName = courts.find((c) => c.id === currentCourtId)?.ten ?? "";

  return (
    <div className={styles.page} data-ban-thu-ky>
      <header className={styles.topbar}>
        <div className={styles.topbarIdentity}>
          <span className={styles.pageEyebrow}>Điều hành thi đấu</span>
          <h1 className={styles.title}>Bàn thư ký</h1>
          {!court.courtReady && (
            <strong role="status">
              Đang đồng bộ sân · Tạm dừng tự mở lượt
            </strong>
          )}
        </div>

        <div className={styles.topbarActions}>
          {court.ganSan ? (
            <span className={styles.courtLabel}>{courtName}</span>
          ) : (
            <select
              className={styles.courtSelect}
              value={currentCourtId}
              aria-label="Chọn sân đang thao tác"
              title="Sân đang thao tác"
              onChange={(e) => court.setCurrentCourtId(e.target.value)}>
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ten}
                </option>
              ))}
            </select>
          )}
          {publicScreen.coTheDungMayChu ? (
            <>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={publicScreen.openPublicScreenExtended}
                disabled={publicScreen.dangMoManHinh}>
                <MonitorUp size={16} />
                {publicScreen.dangMoManHinh
                  ? "Đang mở..."
                  : "Mở màn hình công khai (máy chủ)"}
              </button>
              {publicScreen.manHinhCKDangChay && (
                <button
                  type="button"
                  className={styles.btnGhost}
                  onClick={publicScreen.closePublicScreenExtended}>
                  <MonitorX size={16} /> Đóng màn hình công khai (máy chủ)
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className={styles.btnGhost}
              onClick={publicScreen.openPublicScreenTab}>
              <MonitorUp size={16} /> Mở màn hình công khai
            </button>
          )}
          <span className={styles.fullscreen}>
            <FullscreenButton />
          </span>
        </div>
      </header>

      <div
        className={styles.tabsBar}
        role="tablist"
        aria-label="Chức năng bàn thư ký">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? styles.tabActive : styles.tab}
            onClick={() => handleTabClick(id)}>
            <Icon size={16} />{" "}
            <span>
              {/* Điện thoại hẹp thì bỏ chữ "thi đấu", xem _khung.scss. */}
              {label.startsWith("Lịch") ? (
                <>
                  Lịch <span className={styles.tabPhu}>thi đấu </span>
                  {label.replace("Lịch thi đấu ", "")}
                </>
              ) : (
                label
              )}
            </span>
            {id === "dieu_hanh_dk" && activeOnMyCourt && (
              <span
                className={styles.tabDot}
                title="Sân đang có trận đối kháng"
              />
            )}
          </button>
        ))}
      </div>

      {tab === "lich_dk" && (
        <DoiKhangScheduleTab
          numbered={combat.numbered}
          eventOf={data.eventOf}
          athleteName={data.athleteName}
          athleteTeam={data.athleteTeam}
          currentCourtId={currentCourtId}
          courts={courts}
          onStart={combat.openIntoCourt}
          onQuickFinish={combat.quickFinish}
          onEditResult={combat.editMatchResult}
          onReplay={combat.replayMatch}
          onReviewMatch={openReview}
        />
      )}

      {tab === "lich_quyen" && (
        <QuyenScheduleTab
          items={quyenSchedule.quyenNumbered}
          quyenJudgeScores={data.quyenJudgeScores}
          quyenLuotHoanThanh={data.quyenLuotHoanThanh}
          courtName={courtName}
          onStart={quyenSchedule.startQuyenPerformance}
        />
      )}

      {tab === "dieu_hanh_dk" &&
        (eventSummary?.loai === "doi_khang" ? (
          <EventSummaryView
            summary={eventSummary}
            onClose={summary.closeEventSummary}
          />
        ) : reviewMatch ? (
          <XemLaiDoiKhangTab
            key={reviewMatch.match.id}
            match={reviewMatch.match}
            eventTen={reviewMatch.eventTen}
            so={reviewMatch.so}
            athleteName={data.athleteName}
            athleteTeam={data.athleteTeam}
            matchState={reviewMatch.matchState}
            log={reviewMatch.log}
            onBack={() => setReviewMatch(null)}
          />
        ) : !activeOnMyCourt || !activeEvent ? (
          <div className={styles.noMatch}>
            {combat.vdvDangThiSanKhac ? (
              <p>
                Trận #{combat.vdvDangThiSanKhac.so} đang chờ: VĐV{" "}
                {data.athleteName(combat.vdvDangThiSanKhac.athleteId)} còn thi đấu ở sân khác.
                Trận sẽ tự mở khi VĐV thi xong, hoặc chọn trận khác trong lịch.
              </p>
            ) : court.dangNghiDoiKhang ? (
              <p>
                Sân đang được cho nghỉ — nên chọn 1 trận đấu trong danh sách nếu
                muốn bắt đầu.
              </p>
            ) : (
              <p>
                Sân đang trống — hiện chưa có trận nào đủ 2 VĐV và sẵn sàng để
                tự động bắt đầu. Xem tab "Lịch thi đấu đối kháng" để biết đang
                chờ gì, hoặc bấm "Bắt đầu" thủ công ở 1 trận cụ thể.
              </p>
            )}
          </div>
        ) : (
          <DieuHanhDoiKhangTab
            key={activeOnMyCourt.id}
            match={activeOnMyCourt}
            trongTaiList={data.trongTaiList}
            eventTen={activeEvent.tenDayDu}
            so={
              combat.numbered.find((x) => x.match.id === activeOnMyCourt.id)?.so
            }
            athleteName={data.athleteName}
            athleteTeam={data.athleteTeam}
            onEndMatch={async (lyDo, thang, live) => {
              await combat.finishMatch(
                activeOnMyCourt,
                activeEvent.id,
                lyDo,
                thang,
                live,
              );
            }}
            isLastMatchOfEvent={(coNguoiThang) =>
              isLastMatch(
                activeOnMyCourt,
                combat.numbered.filter((x) => x.event.id === activeEvent.id).map((x) => x.match),
                coNguoiThang,
              )
            }
            onEndMatchAndShowSummary={(lyDo, thang, live) =>
              summary.publishDoiKhangSummary(
                activeOnMyCourt,
                activeEvent.id,
                lyDo,
                thang,
                live,
              )
            }
            onGoTranChoBatDau={combat.boTranChoBatDauDoiKhang}
            dangGoTranChoBatDau={combat.dangBoTranDoiKhang}
            choPhepHiepPhu={data.tournament?.choPhepHiepPhu ?? false}
            cuaSoDongThuanGiay={data.tournament?.cuaSoDongThuanGiay ?? 1.5}
          />
        ))}

      {tab === "dieu_hanh_quyen" &&
        (eventSummary?.loai === "quyen" ? (
          <EventSummaryView
            summary={eventSummary}
            onClose={summary.closeEventSummary}
          />
        ) : (
          <DieuHanhQuyenTab
            key={currentCourtId}
            courtId={currentCourtId}
            quyenJudgeScores={data.quyenJudgeScores}
            quyenNumbered={quyenSchedule.quyenNumbered}
            trongTaiList={data.trongTaiList}
            onLuotXong={(marked) => {
              data.setQuyenLuotHoanThanh((prev) => [
                ...prev.filter(
                  (t) =>
                    t.eventId !== marked.eventId ||
                    t.athleteId !== marked.athleteId ||
                    t.teamId !== marked.teamId,
                ),
                marked,
              ]);
              void data.completed.refresh();
            }}
            onThiLai={(turn) => {
              const otherTurn = (
                r: Pick<typeof turn, "eventId" | "athleteId" | "teamId">,
              ) =>
                r.eventId !== turn.eventId ||
                r.athleteId !== turn.athleteId ||
                r.teamId !== turn.teamId;
              data.setQuyenJudgeScores((prev) => prev.filter(otherTurn));
              data.setQuyenLuotHoanThanh((prev) => prev.filter(otherTurn));
              void data.scores.refresh();
              void data.completed.refresh();
            }}
            isLastOfEvent={quyenSchedule.isLastQuyenOfEvent}
            daXacNhanXong={(live) =>
              data.quyenLuotHoanThanh.some(
                (t) =>
                  t.eventId === live.eventId &&
                  t.athleteId === live.athleteId &&
                  t.teamId === live.teamId,
              )
            }
            onXemTongKet={summary.publishQuyenSummary}
          />
        ))}

      {tab === "trong_tai" && (
        <TrongTaiTab
          courts={courts}
          trongTaiList={data.trongTaiList}
          onRefresh={data.refreshTrongTai}
        />
      )}
    </div>
  );
}

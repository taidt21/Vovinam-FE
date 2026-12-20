import { useEffect, useMemo, useState } from "react";
import { Award, Swords } from "lucide-react";
import type { CourtBasic } from "../../lib/utils/courts";
import { usePressedLights } from "../../lib/realtime/usePressedLights";
import {
  formatMmSs,
  getMatchSnapshot,
  subscribeMatchState,
  tinhThoiGianConLai,
} from "../../lib/realtime/liveMatchStore";
import { serverNow } from "../../lib/realtime/serverClock";
import {
  ensureJoinedCourt,
  subscribeConnectionState,
} from "../../lib/realtime/matchHubConnection";
import { getQuyenSnapshot, subscribeQuyenState } from "../../lib/realtime/liveQuyenStore";
import type { LiveQuyenState } from "../../types/liveQuyen";
import type { CompetitionEvent, LiveMatchState, Match, Tournament } from "../../types";
import { apiGet } from "../../lib/api/api";
import { watchHubData } from "../../lib/realtime/watchHubData";
import { fetchEvents } from "../../lib/api/eventsApi";
import { fetchMatches } from "../../lib/api/matchesApi";
import { numberDoiKhangMatches } from "../../lib/domain/bracket";
import { fetchTrongTai } from "../../lib/api/trongTaiApi";
import {
  getEventSummarySnapshot,
  subscribeEventSummary,
} from "../../lib/realtime/eventSummaryStore";
import type { EventSummaryState } from "../../types/eventSummary";
import { defaultPortrait } from "../../lib/utils/portrait";
import EventSummaryView from "../../components/EventSummary/EventSummaryView";
import QuyenScreen from "./QuyenCongKhaiScreen";
import styles from "./ManHinhCongKhai.module.scss";
import PublicTopHeader from "./components/PublicTopHeader";
import JudgePanel from "./components/JudgePanel";
import AthleteBar from "./components/AthleteBar";
import { useCourtFullscreen } from "./useCourtFullscreen";

const DEFAULT_TOURNAMENT_NAME = "GIẢI VOVINAM";

export default function CourtScreen({
  court,
  autoFullscreen,
  matchNumberFallback,
}: {
  court: CourtBasic;
  autoFullscreen: boolean;
  matchNumberFallback: string | null;
}) {
  const [live, setLive] = useState<LiveMatchState | null>(() => getMatchSnapshot(court.id));
  const [liveQuyen, setLiveQuyen] = useState<LiveQuyenState | null>(() =>
    getQuyenSnapshot(court.id),
  );
  const [eventSummary, setEventSummary] = useState<EventSummaryState | null>(() =>
    getEventSummarySnapshot(court.id),
  );
  const [, setTick] = useState(0);
  const [tournamentName, setTournamentName] = useState(DEFAULT_TOURNAMENT_NAME);
  const [cuaSoDongThuanGiay, setCuaSoDongThuanGiay] = useState(1.5);
  useEffect(() => {
    setLive(getMatchSnapshot(court.id));
    const unsub = subscribeMatchState(court.id, setLive);
    const unsubConn = subscribeConnectionState((connected) => {
      if (connected) ensureJoinedCourt(court.id).catch(() => {});
    });

    const watchdog = setInterval(() => {
      if (!getMatchSnapshot(court.id)) {
        ensureJoinedCourt(court.id).catch(() => {});
      }
    }, 3000);

    return () => {
      unsub();
      unsubConn();
      clearInterval(watchdog);
    };
  }, [court.id]);

  useEffect(() => {
    setLiveQuyen(getQuyenSnapshot(court.id));
    const unsub = subscribeQuyenState(court.id, setLiveQuyen);
    const unsubConn = subscribeConnectionState((connected) => {
      if (connected) ensureJoinedCourt(court.id).catch(() => {});
    });
    return () => {
      unsub();
      unsubConn();
    };
  }, [court.id]);

  useEffect(() => {
    setEventSummary(getEventSummarySnapshot(court.id));
    return subscribeEventSummary(court.id, setEventSummary);
  }, [court.id]);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  useEffect(() => watchHubData(["EventsChanged"], fetchEvents, setEvents), []);
  useEffect(() => watchHubData(["MatchesChanged"], fetchMatches, setMatches), []);
  useEffect(
    () =>
      watchHubData(
        ["TournamentChanged"],
        () => apiGet<Tournament>("/tournament"),
        (tournament) => {
          setTournamentName(
            tournament.ten?.trim().toLocaleUpperCase("vi") || DEFAULT_TOURNAMENT_NAME,
          );
          setCuaSoDongThuanGiay(tournament.cuaSoDongThuanGiay ?? 1.5);
        },
      ),
    [],
  );

  const matchNumber = useMemo(() => {
    const byEvent: Record<string, Match[]> = {};
    for (const match of matches) {
      if (!byEvent[match.eventId]) byEvent[match.eventId] = [];
      byEvent[match.eventId].push(match);
    }

    const current = numberDoiKhangMatches(events, byEvent).find(
      ({ match }) => match.courtId === court.id && match.trangThai === "dang_thi",
    );
    if (current) return current.so;
    const fallback = Number(matchNumberFallback);
    return Number.isFinite(fallback) && fallback > 0 ? fallback : null;
  }, [events, matches, court.id, matchNumberFallback]);

  // id -> thuTuGiamDinh (1-5) — MỖI LẦN BẤM ĐÈN chỉ gửi lên đúng
  // giamDinhId (GUID của trọng tài) + điểm, KHÔNG hề kèm số thứ tự 1-5
  // nào (xem PressedLights type). Không có bản đồ này thì không cách
  // nào biết đèn cần sáng ĐÚNG HÀNG nào — số thứ tự chỉ nằm ở dữ liệu
  // TrongTai (do Bàn thư ký gán sân/vị trí), phải tải riêng và tự khớp
  // theo id, không được đoán/suy diễn từ tên field lạ trên payload bấm
  // đèn (payload đó không có, và cũng không nên có — tách đúng 2 việc:
  // "ai vừa bấm" và "người đó đang ở vị trí nào" là 2 dữ liệu khác nhau).
  const [judgePositions, setJudgePositions] = useState<Record<string, number>>({});

  useEffect(
    () =>
      watchHubData(["TrongTaiChanged"], fetchTrongTai, (list) => {
        const map: Record<string, number> = {};
        for (const judge of list) {
          if (judge.courtId === court.id && judge.thuTuGiamDinh !== null) {
            map[judge.id] = judge.thuTuGiamDinh;
          }
        }
        setJudgePositions(map);
      }),
    [court.id],
  );

  useCourtFullscreen(autoFullscreen);

  const pressed = usePressedLights(court.id, cuaSoDongThuanGiay);
  // Chuông giờ CHỈ phát ở Bàn thư ký (DieuHanhDoiKhangTab.tsx, gọi trực
  // tiếp ngay tại đúng hành động — bắt đầu hiệp/hết giờ), KHÔNG còn phát
  // ở đây nữa — màn công khai và Bàn thư ký thường CÙNG 1 THIẾT BỊ vật
  // lý (theo xác nhận thực tế của người dùng hệ thống), nên trước đây
  // 2 nơi TỰ ĐỘNG LẬP cùng phát chuông độc lập gây chồng tiếng/nghe như
  // "reo bừa bãi". Chuông là tín hiệu ra hiệu cho VĐV đang thi đấu nên
  // phải chỉ phát từ ĐÚNG 1 NGUỒN DUY NHẤT.

  const compactHeader = (
    <header className={styles.compactHeader}>
      <span className={styles.compactTournament}>{tournamentName}</span>
      <span className={styles.compactCourt}>{court.ten}</span>
    </header>
  );

  if (eventSummary) {
    return (
      <div className={styles.screen}>
        {compactHeader}
        <div className={styles.eventSummaryPublicShell}>
          <EventSummaryView summary={eventSummary} publicMode />
        </div>
      </div>
    );
  }

  if (!live && liveQuyen) {
    const key = JSON.stringify([
      court.id,
      liveQuyen.eventId,
      liveQuyen.athleteId,
      liveQuyen.teamId,
      liveQuyen.replayOf,
    ]);
    return (
      <QuyenScreen
        key={key}
        header={compactHeader}
        live={liveQuyen}
        events={events}
        judgePositions={judgePositions}
      />
    );
  }

  if (!live) {
    return (
      <div className={styles.screen}>
        {compactHeader}
        <div className={styles.idleState}>
          <Swords size={64} />
          <span>Đang chờ trận tiếp theo</span>
        </div>
      </div>
    );
  }

  const remaining = tinhThoiGianConLai(live);
  const dangNghi = live.trangThai === "nghi_giua_hiep";
  const dangTamDung = live.trangThai === "tam_dung";
  const dangYTe = live.trangThai === "y_te";
  const daKetThuc = live.trangThai === "da_ket_thuc";
  const choBatDau = live.trangThai === "cho_bat_dau";

  // Đếm ngược 60s riêng cho y tế — tính lại mỗi giây nhờ "tick" (state ở
  // trên) buộc component re-render, y hệt cơ chế của DieuHanhDoiKhangTab.
  const yTeConLaiGiay = dangYTe
    ? Math.max(0, 60 - (serverNow() - live.yTeBatDauLuc) / 1000)
    : 0;

  const sideClass = (nguoiThang: "do" | "xanh") =>
    !daKetThuc ? "" : live.nguoiThang === nguoiThang ? styles.sideWinner : styles.sideLoser;

  const timerTitle = daKetThuc
    ? "KẾT THÚC"
    : dangNghi
      ? `Nghỉ hiệp ${live.hiepHienTai}`
      : `Hiệp ${live.hiepHienTai}`;

  const statusLabel = choBatDau
    ? "SẮP THI ĐẤU"
    : dangYTe
      ? `Y TẾ — ${live.dangGoiYTe === "do" ? "ĐỎ" : "XANH"}`
      : dangTamDung
        ? "TẠM DỪNG"
        : dangNghi
          ? "NGHỈ GIỮA HIỆP"
          : null;

  const yTeBenLabel =
    live.dangGoiYTe === "do" ? "ĐỎ" : live.dangGoiYTe === "xanh" ? "XANH" : "VĐV";

  return (
    <div className={styles.combatScreen}>
      <PublicTopHeader
        tournamentName={tournamentName}
        courtName={court.ten}
        matchNumber={matchNumber}
        roundLabel={timerTitle}
        timeLabel={daKetThuc ? "--:--" : formatMmSs(remaining)}
        statusLabel={statusLabel}
      />

      <JudgePanel
        side="do"
        presses={choBatDau ? [] : pressed.do}
        judgePositions={judgePositions}
      />

      <main className={styles.fightStage}>
        <section
          className={`${styles.fighterSide} ${styles.redSide} ${sideClass("do")} ${dangYTe ? styles.fighterSideMedicalDim : ""}`}
        >
          {(live.nhacNhoDo > 0 || live.soCanhCaoDo > 0) && (
            <div className={styles.canhBaoOverlay}>
              {live.nhacNhoDo > 0 && (
                <span className={styles.nhacNhoMark}>{"!".repeat(live.nhacNhoDo)}</span>
              )}
              {live.soCanhCaoDo > 0 && (
                <span className={styles.canhCaoIcons}>
                  {Array.from({ length: live.soCanhCaoDo }, (_, i) => (
                    <span key={i} className={styles.canhCaoIcon}>
                      ⚠
                    </span>
                  ))}
                </span>
              )}
            </div>
          )}
          <div className={styles.scoreValue}>{live.diemChinhThucDo}</div>
          {daKetThuc && live.nguoiThang === "do" && (
            <div className={`${styles.winnerTag} ${styles.winnerTagLeft}`}>
              <Award size={22} /> THẮNG
            </div>
          )}
          <AthleteBar
            side="do"
            name={live.tenDo}
            unit={live.donViDo}
            photoUrl={live.anhDo}
            fallbackUrl={defaultPortrait(
              live.gioiTinhDo,
              `/api/portraits/matches/${live.matchId}/do`,
            )}
          />
        </section>

        <section
          className={`${styles.fighterSide} ${styles.blueSide} ${sideClass("xanh")} ${dangYTe ? styles.fighterSideMedicalDim : ""}`}
        >
          {(live.nhacNhoXanh > 0 || live.soCanhCaoXanh > 0) && (
            <div className={styles.canhBaoOverlay}>
              {live.nhacNhoXanh > 0 && (
                <span className={styles.nhacNhoMark}>{"!".repeat(live.nhacNhoXanh)}</span>
              )}
              {live.soCanhCaoXanh > 0 && (
                <span className={styles.canhCaoIcons}>
                  {Array.from({ length: live.soCanhCaoXanh }, (_, i) => (
                    <span key={i} className={styles.canhCaoIcon}>
                      ⚠
                    </span>
                  ))}
                </span>
              )}
            </div>
          )}
          <div className={styles.scoreValue}>{live.diemChinhThucXanh}</div>
          {daKetThuc && live.nguoiThang === "xanh" && (
            <div className={`${styles.winnerTag} ${styles.winnerTagRight}`}>
              <Award size={22} /> THẮNG
            </div>
          )}
          <AthleteBar
            side="xanh"
            name={live.tenXanh}
            unit={live.donViXanh}
            photoUrl={live.anhXanh}
            fallbackUrl={defaultPortrait(
              live.gioiTinhXanh,
              `/api/portraits/matches/${live.matchId}/xanh`,
            )}
          />
        </section>

        {dangYTe && (
          <div className={styles.medicalOverlay}>
            <div className={styles.medicalOverlayTitle}>Y TẾ CAN THIỆP</div>
            <div
              className={`${styles.medicalOverlaySide} ${live.dangGoiYTe === "do" ? styles.medicalOverlaySideRed : styles.medicalOverlaySideBlue}`}
            >
              {yTeBenLabel}
            </div>
            <div className={styles.medicalOverlayTimer}>{formatMmSs(yTeConLaiGiay)}</div>
          </div>
        )}
      </main>

      <JudgePanel
        side="xanh"
        presses={choBatDau ? [] : pressed.xanh}
        judgePositions={judgePositions}
      />
    </div>
  );
}

import { useHubData } from "../../lib/realtime/useHubData";
import { useMemo, useRef, useState } from "react";
import { FileDown, FileText } from "lucide-react";
import type { AthleteRecord, Match, Tournament } from "../../types";
import { fetchEvents } from "../../lib/api/eventsApi";
import { apiGet } from "../../lib/api/api";
import { numberDoiKhangMatches } from "../../lib/domain/bracket";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";
import { fetchStandings } from "../../lib/api/standingsApi";
import type { Standings } from "../../lib/domain/medals";
import { toAthleteArray } from "./helpers";
import type { TienDo } from "./types";
import ResultEventPanel from "./components/ResultEventPanel";
import TongSapTab from "./tabs/TongSapTab";
import DoiKhangResultView from "./tabs/DoiKhangResultView";
import QuyenResultView from "./tabs/QuyenResultView";
import styles from "./KetQua.module.scss";
import FullscreenButton from "../../components/FullscreenButton/FullscreenButton";
import { reportTitle } from "../../lib/utils/printTitles";
import { buildReport } from "./export/reportData";
import { exportKetQuaWord } from "./export/exportWord";
import { exportKetQuaPdf } from "./export/exportPdf";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const readAthletes = () => apiGet<AthleteRecord[]>("/dashboard/athletes");
const readTeams = () =>
  apiGet<{ id: string; ten: string }[]>("/dashboard/teams");
const standingsEvents = [
  "MatchesChanged",
  "PerformanceOrdersChanged",
  "QuyenScoresChanged",
  "QuyenTurnsChanged",
  "AthletesChanged",
  "EventsChanged",
  "TournamentChanged",
];
const emptyStandings: Standings = {
  matches: [],
  orders: [],
  scores: [],
  turns: [],
  doiKhang: {},
  quyen: {},
  medalTally: [],
};

const TABS = [
  { ma: "tong_sap", ten: "Tổng sắp" },
  { ma: "doi_khang", ten: "Đối kháng" },
  { ma: "quyen", ten: "Quyền" },
] as const;
type Tab = (typeof TABS)[number]["ma"];

const readTournament = () => apiGet<Tournament>("/tournament");

// Sửa một phiếu chưa khóa chưa làm thay đổi danh sách điểm đã khóa.
function lockedResultsChanged(payload: unknown) {
  const update = payload as { kind?: string; giamKhaoId?: string } | null;
  return !(update?.kind === "score" && update.giamKhaoId);
}

export default function KetQua() {
  const eventsData = useHubData("EventsChanged", fetchEvents, []);
  const athletesData = useHubData("AthletesChanged", readAthletes, []);
  const teamsData = useHubData("TeamsChanged", readTeams, []);
  const results = useHubData(
    standingsEvents,
    fetchStandings,
    emptyStandings,
    lockedResultsChanged,
  );
  const tournamentData = useHubData<Tournament | null>(
    "TournamentChanged",
    readTournament,
    null,
  );
  const events = eventsData.value;
  const athletes = athletesData.value;
  const teams = teamsData.value;
  const tournament = tournamentData.value;
  const {
    matches,
    orders,
    scores: quyenScores,
    turns: quyenLuotHoanThanh,
    medalTally,
    doiKhang,
    quyen,
  } = results.value;
  const sources = [
    eventsData,
    athletesData,
    teamsData,
    results,
    tournamentData,
  ];
  const loading = sources.some((source) => source.status !== "ready");
  const failed = sources.some((source) => source.status === "error");
  const canExport = sources.every((source) => source.isCurrent);
  const [tab, setTab] = useState<Tab>("tong_sap");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"word" | "pdf" | null>(null);
  const detailRef = useRef<HTMLElement>(null);

  const athleteName = (id: string | null): string =>
    id ? (athletes.find((a) => a.id === id)?.hoTen ?? "—") : "—";
  const teamName = (id: string): string =>
    teams.find((t) => t.id === id)?.ten ?? "—";
  const athleteTeamName = (athleteId: string | null): string => {
    if (!athleteId) return "—";
    const a = athletes.find((x) => x.id === athleteId);
    return a ? teamName(a.teamId) : "—";
  };

  const thanhVienCuaDoi = (teamId: string, eventId: string): string[] =>
    orders
      .find((o) => o.eventId === eventId && o.teamId === teamId)
      ?.roster?.map((m) => m.hoTen) ??
    athletes
      .filter((a) => a.teamId === teamId && a.eventIds.includes(eventId))
      .map((a) => a.hoTen);

  const doiKhangEvents = useMemo(
    () =>
      events
        .filter(
          (e) =>
            e.loai === "doi_khang" && matches.some((m) => m.eventId === e.id),
        )
        .sort((a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi)),
    [events, matches],
  );
  const quyenEvents = useMemo(
    () =>
      events
        .filter(
          (e) => e.loai === "quyen" && orders.some((o) => o.eventId === e.id),
        )
        .sort((a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi)),
    [events, orders],
  );

  const eventsInTab = tab === "doi_khang" ? doiKhangEvents : quyenEvents;
  const selected =
    events.find(
      (e) => e.id === selectedEventId && eventsInTab.some((x) => x.id === e.id),
    ) ?? eventsInTab[0];

  const numbered = useMemo(() => {
    const byEvent: Record<string, Match[]> = {};
    for (const m of matches) {
      if (!byEvent[m.eventId]) byEvent[m.eventId] = [];
      byEvent[m.eventId].push(m);
    }
    return numberDoiKhangMatches(events, byEvent);
  }, [events, matches]);
  const soByMatchId = useMemo(
    () => new Map(numbered.map((x) => [x.match.id, x.so])),
    [numbered],
  );

  const tienDo = useMemo(() => {
    const theoNoiDung = new Map<string, TienDo>();
    for (const ev of doiKhangEvents) {
      const list = matches.filter((m) => m.eventId === ev.id);
      theoNoiDung.set(ev.id, {
        xong: list.filter((m) => m.trangThai === "da_hoan_thanh").length,
        tong: list.length,
        coKetQua: !!doiKhang[ev.id],
        choPhanHang: false,
      });
    }
    for (const ev of quyenEvents) {
      const list = orders.filter((o) => o.eventId === ev.id);
      const turns = quyenLuotHoanThanh.filter((x) => x.eventId === ev.id);
      theoNoiDung.set(ev.id, {
        xong: list.filter((o) =>
          turns.some((x) => x.athleteId === o.athleteId && x.teamId === o.teamId),
        ).length,
        tong: list.length,
        coKetQua: !!quyen[ev.id]?.hoanThanh,
        choPhanHang: !!quyen[ev.id]?.choPhanHang,
      });
    }
    return theoNoiDung;
  }, [doiKhangEvents, quyenEvents, matches, orders, quyenLuotHoanThanh, doiKhang, quyen]);

  const demKetQua = (list: typeof events) =>
    `${list.filter((ev) => tienDo.get(ev.id)?.coKetQua).length}/${list.length}`;
  const demXong = (list: typeof events) => {
    const cac = list.map((ev) => tienDo.get(ev.id)!);
    return `${cac.reduce((n, t) => n + t.xong, 0)}/${cac.reduce((n, t) => n + t.tong, 0)}`;
  };

  const tenGiai = reportTitle(tournament?.ten);

  const buildReportData = () =>
    buildReport({ events, athletes, teams, doiKhang, quyen, orders });

  const handleExportWord = async () => {
    setExporting("word");
    try {
      const report = buildReportData();
      const blob = await exportKetQuaWord(report, tenGiai);
      downloadBlob(blob, "bao-cao-ket-qua.docx");
    } catch {
      window.alert("Xuất Word thất bại. Vui lòng thử lại.");
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = () => {
    setExporting("pdf");
    try {
      const report = buildReportData();
      const blob = exportKetQuaPdf(report, tenGiai);
      downloadBlob(blob, "ket-qua-trao-giai.pdf");
    } catch {
      window.alert("Xuất PDF thất bại. Vui lòng thử lại.");
    } finally {
      setExporting(null);
    }
  };

  const selectTab = (nextTab: Tab) => {
    setTab(nextTab);
    setSelectedEventId(null);
  };

  const chonNoiDung = (id: string) => {
    setSelectedEventId(id);
    // Màn hẹp xếp chi tiết bên dưới danh sách: cuộn xuống để thấy ngay.
    const detail = detailRef.current;
    if (detail && detail.getBoundingClientRect().top > window.innerHeight / 2) {
      detail.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (loading)
    return (
      <div className={styles.page}>
        <div className={styles.emptyState} role="status">
          {failed
            ? "Chưa tải được dữ liệu. Đang thử kết nối lại…"
            : "Đang tải dữ liệu..."}
        </div>
      </div>
    );

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.pageEyebrow}>Kết quả thi đấu</span>
          <h1 className={styles.pageTitle}>Kết quả & báo cáo</h1>
          <p className={styles.pageSubtitle}>
            Xem huy chương, kết quả từng nội dung và xuất file báo cáo.
          </p>
        </div>
        <div className={styles.exports} role="group" aria-label="Xuất kết quả">
          <span>Xuất kết quả</span>
          <div>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={handleExportWord}
              disabled={exporting !== null || !canExport}
            >
              <FileText size={16} />
              {exporting === "word" ? "Đang xuất..." : "Báo cáo Word"}
            </button>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={handleExportPdf}
              disabled={exporting !== null || !canExport}
            >
              <FileDown size={16} />
              {exporting === "pdf" ? "Đang xuất..." : "Bản trao giải PDF"}
            </button>
            <FullscreenButton />
          </div>
        </div>
      </header>

      <div className={styles.tabsRow}>
        <div className={styles.tabs} role="tablist" aria-label="Loại kết quả">
          {TABS.map(({ ma, ten }) => (
            <button
              key={ma}
              type="button"
              role="tab"
              aria-selected={ma === tab}
              className={ma === tab ? styles.tabActive : styles.tab}
              onClick={() => selectTab(ma)}
            >
              {ten}
              {ma !== "tong_sap" && (
                <small>
                  <span>có kết quả </span>
                  {demKetQua(ma === "quyen" ? quyenEvents : doiKhangEvents)}
                </small>
              )}
            </button>
          ))}
        </div>
        <span className={styles.total}>
          Đã xong: <strong>{demXong(doiKhangEvents)}</strong> trận đối kháng,{" "}
          <strong>{demXong(quyenEvents)}</strong> lượt quyền
        </span>
      </div>

      {tab === "tong_sap" ? (
        <TongSapTab
          tally={medalTally}
          teamName={teamName}
          heSo={{
            vang: tournament?.heSoVang ?? 50,
            bac: tournament?.heSoBac ?? 20,
            dong: tournament?.heSoDong ?? 10,
          }}
        />
      ) : (
        <div className={styles.workspace}>
          <div className={styles.workspaceGrid}>
            <ResultEventPanel
              key={tab}
              events={eventsInTab}
              selectedId={selected?.id}
              tienDo={tienDo}
              donVi={tab === "doi_khang" ? "trận" : "lượt"}
              emptyText="Chưa có nội dung nào đã bốc thăm"
              onSelect={chonNoiDung}
            />
            <section ref={detailRef} className={styles.detail} aria-label="Kết quả nội dung">
              {!selected ? (
                <p className={styles.emptyState}>
                  Chưa có nội dung để hiển thị. Bốc thăm ở trang Nội dung & bốc thăm trước.
                </p>
              ) : tab === "doi_khang" ? (
                <DoiKhangResultView
                  event={selected}
                  tienDo={tienDo.get(selected.id)!}
                  medals={doiKhang[selected.id]}
                  matches={matches.filter((m) => m.eventId === selected.id)}
                  athletes={toAthleteArray(athletes)}
                  teams={teams}
                  soByMatchId={soByMatchId}
                  athleteTeamName={athleteTeamName}
                  athleteName={athleteName}
                />
              ) : (
                <QuyenResultView
                  event={selected}
                  tienDo={tienDo.get(selected.id)!}
                  orders={orders.filter((o) => o.eventId === selected.id)}
                  scores={quyenScores.filter((s) => s.eventId === selected.id)}
                  quyenLuotHoanThanh={quyenLuotHoanThanh}
                  athleteName={athleteName}
                  athleteTeamName={athleteTeamName}
                  teamName={teamName}
                  thanhVienCuaDoi={thanhVienCuaDoi}
                  result={quyen[selected.id]}
                />
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

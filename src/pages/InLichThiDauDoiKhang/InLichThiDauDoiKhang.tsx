import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { AthleteRecord, CompetitionEvent, Match } from "../../types";
import { fetchEvents } from "../../lib/api/eventsApi";
import { apiGet } from "../../lib/api/api";
import { numberDoiKhangMatches, winnerLabel } from "../../lib/domain/bracket";
import { compareNhomTuoi, formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import styles from "./InLichThiDauDoiKhang.module.scss";
import { teamName } from "../../lib/domain/performanceOrders";
import { gioiTinhLabel } from "../../lib/pdf/scheduleLabels";
import {
  nhanVong,
  tenHangCan,
  type MauBadge,
  rgbCss,
  mauVong,
  MAU_HANG_CAN,
  type VdvSide,
} from "./presentation";
import { exportSchedule } from "./exportSchedule";

function Badge({ mau, text, vienThoi }: { mau: MauBadge; text: string; vienThoi?: boolean }) {
  return (
    <span
      className={styles.badge}
      style={
        vienThoi
          ? { border: `1.5px solid ${rgbCss(mau.bg)}`, color: rgbCss(mau.text) }
          : { background: rgbCss(mau.bg), color: rgbCss(mau.text) }
      }
    >
      {text}
    </span>
  );
}

export default function InLichThiDauDoiKhang() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [teams, setTeams] = useState<{ id: string; ten: string }[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportLoi, setExportLoi] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchEvents(),
      apiGet<AthleteRecord[]>("/dashboard/athletes"),
      apiGet<{ id: string; ten: string }[]>("/dashboard/teams"),
      apiGet<Match[]>("/matches"),
    ])
      .then(([eventsData, athletesData, teamsData, matchesData]) => {
        setEvents(eventsData);
        setAthletes(athletesData);
        setTeams(teamsData);
        setMatches(matchesData);
      })
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const bracketsByEvent = useMemo(() => {
    const byEvent: Record<string, Match[]> = {};
    for (const m of matches) {
      if (!byEvent[m.eventId]) byEvent[m.eventId] = [];
      byEvent[m.eventId].push(m);
    }
    return byEvent;
  }, [matches]);

  const doiKhangNumbered = useMemo(
    () => numberDoiKhangMatches(events, bracketsByEvent),
    [events, bracketsByEvent],
  );
  const soByMatchId = useMemo(
    () => new Map(doiKhangNumbered.map((x) => [x.match.id, x.so])),
    [doiKhangNumbered],
  );

  const nhomTuoiList = useMemo(
    () => Array.from(new Set(events.map((e) => e.nhomTuoi))).sort(compareNhomTuoi),
    [events],
  );

  const vdvSide = (
    id: string | null,
    event: CompetitionEvent,
    match: Match,
    mau: "do" | "xanh",
  ): VdvSide => {
    if (!id)
      return {
        ten: winnerLabel(bracketsByEvent[event.id] ?? [], soByMatchId, match.id, mau),
        doi: null,
      };
    const a = athletes.find((x) => x.id === id);
    if (!a) return { ten: "—", doi: null };
    return { ten: a.hoTen, doi: teamName(a.teamId, teams) };
  };

  const xuatPDF = async () => {
    setExportLoi(null);
    setExporting(true);
    try {
      await exportSchedule({ nhomTuoiList, doiKhangNumbered, vdvSide });
    } catch {
      setExportLoi("Xuất PDF thất bại — thử lại, hoặc báo lỗi này lại nếu vẫn không được.");
    } finally {
      setExporting(false);
    }
  };

  if (loading)
    return (
      <div className={styles.page}>
        <p className={styles.hint}>Đang tải dữ liệu...</p>
      </div>
    );
  if (loadError)
    return (
      <div className={styles.page}>
        <p className={styles.hint}>{loadError}</p>
      </div>
    );

  return (
    <div className={styles.page}>
      <button className={styles.exportBtn} onClick={xuatPDF} disabled={exporting}>
        <Download size={16} /> {exporting ? "Đang xuất..." : "Tải file PDF"}
      </button>
      {exportLoi && <p className={styles.exportLoi}>{exportLoi}</p>}

      <h1 className={styles.mainTitle}>Lịch thi đấu đối kháng</h1>
      <p className={styles.hint}>
        Bấm "Tải file PDF" để tải về máy — nội dung xem trước bên dưới chỉ để kiểm tra dữ
        liệu, không dùng để in trực tiếp.
      </p>

      {doiKhangNumbered.length === 0 ? (
        <p className={styles.hint}>Chưa có nội dung đối kháng nào đã bốc thăm.</p>
      ) : (
        nhomTuoiList.map((nt) => {
          const items = doiKhangNumbered.filter((x) => x.event.nhomTuoi === nt);
          if (items.length === 0) return null;
          return (
            <div key={nt} className={styles.ntBlock}>
              <h3 className={styles.ntTitle}>{formatEventNhomTuoi(nt)}</h3>
              <table className={styles.matchTable}>
                <thead>
                  <tr>
                    <th className={styles.colNo} rowSpan={2}>
                      #
                    </th>
                    <th className={styles.colVong} rowSpan={2}>
                      Vòng
                    </th>
                    <th className={styles.colEvent} rowSpan={2}>
                      Hạng cân
                    </th>
                    <th className={styles.colGioiTinh} rowSpan={2}>
                      Giới tính
                    </th>
                    <th className={styles.headerDo} colSpan={2}>
                      Đỏ
                    </th>
                    <th className={styles.headerXanh} colSpan={2}>
                      Xanh
                    </th>
                  </tr>
                  <tr>
                    <th className={styles.subHeaderDo}>VĐV</th>
                    <th className={styles.subHeaderDo}>Đơn vị</th>
                    <th className={styles.subHeaderXanh}>VĐV</th>
                    <th className={styles.subHeaderXanh}>Đơn vị</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(({ event, match, so }) => {
                    const vong = nhanVong(match.vong);
                    const doSide = vdvSide(match.athleteRedId, event, match, "do");
                    const xanhSide = vdvSide(match.athleteBlueId, event, match, "xanh");
                    return (
                      <tr key={match.id}>
                        <td className={styles.colNo}>{so}</td>
                        <td className={styles.colVong}>
                          <Badge mau={mauVong(vong)} text={vong} />
                        </td>
                        <td className={styles.colEvent}>
                          <Badge
                            mau={MAU_HANG_CAN}
                            text={tenHangCan(event.ten, event.gioiTinh)}
                            vienThoi
                          />
                        </td>
                        <td className={styles.colGioiTinh}>
                          {gioiTinhLabel(event.gioiTinh)}
                        </td>
                        <td
                          className={`${styles.colVdvName} ${styles.vdvNameDoCell} ${
                            !match.athleteRedId ? styles.vdvCho : ""
                          }`}
                        >
                          {doSide.ten}
                        </td>
                        <td className={`${styles.colVdvTeam} ${styles.vdvTeamCell}`}>
                          {doSide.doi ?? ""}
                        </td>
                        <td
                          className={`${styles.colVdvName} ${styles.vdvNameXanhCell} ${
                            !match.athleteBlueId ? styles.vdvCho : ""
                          }`}
                        >
                          {xanhSide.ten}
                        </td>
                        <td className={`${styles.colVdvTeam} ${styles.vdvTeamCell}`}>
                          {xanhSide.doi ?? ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { AthleteRecord, CompetitionEvent, Squad } from "../../types";
import { fetchEvents } from "../../lib/api/eventsApi";
import { apiGet } from "../../lib/api/api";
import { compareNhomTuoi, formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import styles from "./InLichThiDauQuyen.module.scss";
import { teamName, individualOrders, squadOrders } from "../../lib/domain/performanceOrders";
import { gioiTinhLabel } from "../../lib/pdf/scheduleLabels";
import type { PerformanceOrderWire } from "../../lib/api/performanceOrderApi";
import { exportSchedule } from "./exportSchedule";

export default function InLichThiDauQuyen() {
  const [events, setEvents] = useState<CompetitionEvent[]>([]);
  const [athletes, setAthletes] = useState<AthleteRecord[]>([]);
  const [teams, setTeams] = useState<{ id: string; ten: string }[]>([]);
  const [orders, setOrders] = useState<PerformanceOrderWire[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportLoi, setExportLoi] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchEvents(),
      apiGet<AthleteRecord[]>("/dashboard/athletes"),
      apiGet<{ id: string; ten: string }[]>("/dashboard/teams"),
      apiGet<PerformanceOrderWire[]>("/performance-orders"),
    ])
      .then(([eventsData, athletesData, teamsData, ordersData]) => {
        setEvents(eventsData);
        setAthletes(athletesData);
        setTeams(teamsData);
        setOrders(ordersData);
      })
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const orderByEvent = useMemo(
    () => individualOrders(orders, athletes, events),
    [orders, athletes, events],
  );
  const squadOrderByEvent = useMemo(
    () => squadOrders(orders, athletes, teams),
    [orders, athletes, teams],
  );

  const squadTeamOf = (s: Squad) => {
    const first = athletes.find((a) => s.athleteIds.includes(a.id));
    return first ? teamName(first.teamId, teams) : "—";
  };

  const squadMembers = (s: Squad): AthleteRecord[] =>
    s.athleteIds
      .map((id) => athletes.find((a) => a.id === id))
      .filter((a): a is AthleteRecord => a !== undefined);

  const quyenEventsReady = useMemo(() => {
    return events
      .filter((e) => e.loai === "quyen")
      .filter((e) =>
        e.hinhThucThi === "doi"
          ? (squadOrderByEvent[e.id]?.length ?? 0) > 0
          : (orderByEvent[e.id]?.length ?? 0) > 0,
      )
      .sort((a, b) => {
        const byAge = compareNhomTuoi(a.nhomTuoi, b.nhomTuoi);
        return byAge !== 0 ? byAge : a.ten.localeCompare(b.ten, "vi");
      });
  }, [events, orderByEvent, squadOrderByEvent]);

  const nhomTuoiList = useMemo(
    () => Array.from(new Set(quyenEventsReady.map((e) => e.nhomTuoi))).sort(compareNhomTuoi),
    [quyenEventsReady],
  );

  const xuatPDF = async () => {
    setExportLoi(null);
    setExporting(true);

    try {
      await exportSchedule({
        nhomTuoiList,
        quyenEventsReady,
        squadOrderByEvent,
        orderByEvent,
        teams,
        squadTeamOf,
        squadMembers,
      });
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

      <h1 className={styles.mainTitle}>Lịch thi đấu quyền</h1>
      <p className={styles.hint}>
        Bấm "Tải file PDF" để tải về máy — nội dung xem trước bên dưới chỉ để kiểm tra dữ
        liệu, không dùng để in trực tiếp.
      </p>

      {quyenEventsReady.length === 0 ? (
        <p className={styles.hint}>
          Chưa có nội dung quyền nào sẵn sàng (đã bốc thăm/xếp thứ tự).
        </p>
      ) : (
        nhomTuoiList.map((nt) => {
          const eventList = quyenEventsReady.filter((e) => e.nhomTuoi === nt);
          if (eventList.length === 0) return null;
          const nhomTuoiLabel = formatEventNhomTuoi(nt);

          return (
            <section key={nt} className={styles.ntBlock}>
              <h3 className={styles.ntTitle}>
                {nhomTuoiLabel === "Hỗn hợp" ? `Nhóm tuổi: ${nhomTuoiLabel}` : nhomTuoiLabel}
              </h3>

              <div className={styles.eventList}>
                {eventList.map((event) => {
                  const isTeam = event.hinhThucThi === "doi";
                  const individuals = orderByEvent[event.id] ?? [];
                  const squads = squadOrderByEvent[event.id] ?? [];

                  return (
                    <article
                      key={event.id}
                      className={`${styles.eventCard} ${
                        isTeam ? styles.teamCard : styles.individualCard
                      }`}
                    >
                      <header className={styles.eventHeader}>
                        <div>
                          <h4 className={styles.eventTitle}>{event.ten}</h4>
                        </div>
                        <div className={styles.eventBadges}>
                          <span className={styles.genderBadge}>
                            {`Giới tính: ${gioiTinhLabel(event.gioiTinh)}`}
                          </span>
                          <span
                            className={isTeam ? styles.teamBadge : styles.individualBadge}
                          >
                            {isTeam ? "Đồng đội" : "Cá nhân"}
                          </span>
                        </div>
                      </header>

                      <div className={styles.tableWrap}>
                        <table className={styles.peopleTable}>
                          <thead>
                            <tr>
                              <th className={styles.colOrder}>STT</th>
                              <th className={styles.colName}>HỌ VÀ TÊN</th>
                              <th className={styles.colTeam}>ĐƠN VỊ</th>
                            </tr>
                          </thead>

                          <tbody>
                            {!isTeam
                              ? individuals.map((a, index) => (
                                  <tr key={a.id}>
                                    <td className={styles.orderCell}>{index + 1}</td>
                                    <td className={styles.nameCell}>{a.hoTen}</td>
                                    <td className={styles.teamCell}>
                                      {teamName(a.teamId, teams)}
                                    </td>
                                  </tr>
                                ))
                              : squads.flatMap((s, squadIndex) => {
                                  const members = squadMembers(s);
                                  const rows = members.length > 0 ? members : [null];

                                  return rows.map((member, memberIndex) => (
                                    <tr key={`${s.id}-${member?.id ?? memberIndex}`}>
                                      {memberIndex === 0 && (
                                        <td
                                          className={`${styles.orderCell} ${styles.groupOrderCell}`}
                                          rowSpan={rows.length}
                                        >
                                          {squadIndex + 1}
                                        </td>
                                      )}

                                      <td className={styles.nameCell}>
                                        {member?.hoTen ?? "—"}
                                      </td>

                                      {memberIndex === 0 && (
                                        <td
                                          className={`${styles.teamCell} ${styles.mergedTeamCell}`}
                                          rowSpan={rows.length}
                                        >
                                          {squadTeamOf(s)}
                                        </td>
                                      )}
                                    </tr>
                                  ));
                                })}
                          </tbody>
                        </table>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

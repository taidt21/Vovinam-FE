import type { CompetitionEvent } from "../../../types";
import type { LockedQuyenScore } from "../../../lib/api/quyenJudgeScoreApi";
import type { QuyenLuotHoanThanhWire } from "../../../lib/api/quyenLuotApi";
import type { LyDoKetThucQuyen } from "../../../types/liveQuyen";
import type { RankingResult } from "../../../lib/domain/medals";
import { tinhDiemQuyenTongHop } from "../../../lib/domain/quyenScoring";
import MedalBox from "../components/MedalBox";
import ResultHead from "../components/ResultHead";
import TieBreakPanel from "../components/TieBreakPanel";
import type { PerformanceOrderWire, TienDo } from "../types";
import { LY_DO_LABEL } from "../helpers";
import styles from "../KetQua.module.scss";

export default function QuyenResultView({
  event,
  tienDo,
  orders,
  scores,
  quyenLuotHoanThanh,
  athleteName,
  athleteTeamName,
  teamName,
  thanhVienCuaDoi,
  result,
  haiHuyChuongDong,
  onTieDecided,
}: {
  event: CompetitionEvent;
  tienDo: TienDo;
  orders: PerformanceOrderWire[];
  scores: LockedQuyenScore[];
  quyenLuotHoanThanh: QuyenLuotHoanThanhWire[];
  athleteName: (id: string | null) => string;
  athleteTeamName: (id: string | null) => string;
  teamName: (id: string) => string;
  thanhVienCuaDoi: (teamId: string, eventId: string) => string[];
  result: RankingResult | undefined;
  haiHuyChuongDong: boolean;
  onTieDecided: () => void;
}) {
  const { hoanThanh, choPhanHang, ranking, ties } = result ?? {
    hoanThanh: false,
    choPhanHang: false,
    ranking: [],
    ties: [],
  };

  // Cá nhân: tên VĐV. Đội: tên các thành viên, tên đoàn ở dòng dưới.
  const nguoiThi = (athleteId: string | null, teamId: string | null) =>
    athleteId
      ? { ten: athleteName(athleteId), doan: athleteTeamName(athleteId) }
      : {
          ten:
            (teamId && thanhVienCuaDoi(teamId, event.id).join(", ")) ||
            "Chưa có danh sách VĐV",
          doan: teamId ? teamName(teamId) : "—",
        };

  const medalItems = hoanThanh
    ? ranking
        .filter((r) => r.huyChuong !== null)
        .map((r) => ({
          hang: r.huyChuong as 1 | 2 | 3,
          ...nguoiThi(r.athleteId, r.teamId),
          diem: r.diem,
        }))
    : [];

  const ketQuaLuot = ({ athleteId, teamId }: PerformanceOrderWire) => {
    const cungLuot = (x: { athleteId: string | null; teamId: string | null }) =>
      x.athleteId === athleteId && x.teamId === teamId;
    const myScores = scores.filter(cungLuot);
    const r = ranking.find(cungLuot);
    const diemRieng = tinhDiemQuyenTongHop(myScores.map((s) => s.diem));
    const luot = quyenLuotHoanThanh.find((x) => x.eventId === event.id && cungLuot(x));

    if (r)
      return (
        <div className={styles.score}>
          <strong>{r.diem.toFixed(2)}</strong>
          <small>{r.huyChuong ? `Hạng ${r.hang}` : "Đã xếp hạng"}</small>
        </div>
      );
    if (diemRieng !== null && (!luot || luot.lyDo === "hoan_thanh"))
      return (
        <div className={styles.score}>
          <strong>{diemRieng.toFixed(2)}</strong>
          <small>Đã đủ 5 điểm</small>
        </div>
      );
    if (luot)
      return (
        <div className={styles.scoreText}>
          <strong>{LY_DO_LABEL[luot.lyDo as LyDoKetThucQuyen] ?? "Đã kết thúc"}</strong>
          <small>Kết thúc lượt</small>
        </div>
      );
    return (
      <div className={styles.scoreWait}>
        <strong>{myScores.length}/5</strong>
        <small>{myScores.length > 0 ? "giám định đã chấm" : "Chờ chấm điểm"}</small>
      </div>
    );
  };

  return (
    <>
      <ResultHead event={event} tienDo={tienDo} donVi="lượt" />

      {choPhanHang && (
        <p role="status" className={styles.warningNote}>
          Có lượt bằng cả tổng điểm và điểm cao nhất. Xếp hạng bên dưới để có kết quả huy chương.
        </p>
      )}
      {medalItems.length > 0 && <MedalBox items={medalItems} />}
      {ties.map((tie) => (
        <TieBreakPanel
          key={tie.signature}
          eventId={event.id}
          tie={tie}
          haiHuyChuongDong={haiHuyChuongDong}
          nguoiThi={(orderId) => {
            const o = orders.find((x) => x.id === orderId);
            return nguoiThi(o?.athleteId ?? null, o?.teamId ?? null);
          }}
          onSaved={onTieDecided}
        />
      ))}

      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Điểm theo thứ tự thi</h3>
        <ol className={styles.resultList}>
          {[...orders]
            .sort((a, b) => a.thuTu - b.thuTu)
            .map((o, i) => {
              const { ten, doan } = nguoiThi(o.athleteId, o.teamId);
              return (
                <li key={o.id}>
                  <span className={styles.orderNo}>{i + 1}</span>
                  <div className={styles.person}>
                    <strong>{ten}</strong>
                    <small>{doan}</small>
                  </div>
                  {ketQuaLuot(o)}
                </li>
              );
            })}
        </ol>
      </section>
    </>
  );
}

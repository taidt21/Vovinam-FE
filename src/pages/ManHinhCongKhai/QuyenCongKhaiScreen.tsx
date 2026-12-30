/** @format */

import { useEffect, useState } from "react";
import type { LiveQuyenState } from "../../types/liveQuyen";
import { tinhGiayHienThi } from "../../lib/realtime/liveQuyenStore";
import { useClockTick } from "../../lib/realtime/useClockTick";
import { watchHubData } from "../../lib/realtime/watchHubData";
import { useHubData } from "../../lib/realtime/useHubData";
import type { QuyenScoreLockWire } from "../../lib/api/quyenJudgeScoreApi";
import { apiGet } from "../../lib/api/api";
import {
  fetchPerformanceOrders,
  type PerformanceOrderWire,
} from "../../lib/api/performanceOrderApi";
import { compareNhomTuoi } from "../../lib/utils/nhomTuoi";
import { tinhDiemQuyenTongHop, xepPhieuVaoGhe } from "../../lib/domain/quyenScoring";
import type { CompetitionEvent } from "../../types";
import AthleteAvatar from "../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../lib/utils/portrait";
import styles from "./QuyenCongKhaiScreen.module.scss";

interface PublicTeam {
  id: string;
  ten: string;
  logoUrl: string | null;
}

const NO_ORDERS: PerformanceOrderWire[] = [];
const NO_TEAMS: PublicTeam[] = [];
const fetchPublicTeams = () => apiGet<PublicTeam[]>("/dashboard/teams");

function responsiveQuyenAvatarSize(): number {
  if (typeof window === "undefined") return 230;

  return Math.round(
    Math.max(180, Math.min(320, window.innerWidth * 0.145, window.innerHeight * 0.29)),
  );
}

// scores TRUYỀN VÀO đã đúng thứ tự vị trí giám định (index 0 = Giám
// định 1...) — xem comment ở nơi gọi hàm này, không tự sắp xếp gì
// thêm ở đây, chỉ xác định trong số điểm ĐÃ ĐÚNG VỊ TRÍ đó, đâu là 3
// điểm giữa (được tính) và đâu là cao/thấp nhất (bị loại).
function getKeptJudgeScoreIndices(scores: number[]): Set<number> {
  if (scores.length <= 2) {
    return new Set(scores.map((_, index) => index));
  }

  const sorted = scores
    .map((score, index) => ({ score, index }))
    .sort((a, b) => a.score - b.score || a.index - b.index);

  const kept = sorted.slice(1, -1);
  return new Set(kept.map((item) => item.index));
}

export default function QuyenScreen({
  header,
  live,
  events,
  judgePositions,
}: {
  header: React.ReactNode;
  live: LiveQuyenState;
  events: CompetitionEvent[];
  judgePositions: Record<string, number>;
}) {
  // Chuông giờ CHỈ phát ở Bàn thư ký (DieuHanhQuyenTab.tsx, gọi trực
  // tiếp ngay lúc bấm "Bắt đầu"), KHÔNG còn phát ở đây — y hệt lý do
  // đã bỏ ở ManHinhCongKhai.tsx (đối kháng): màn công khai và Bàn thư
  // ký thường CÙNG 1 THIẾT BỊ vật lý, 2 nơi tự động phát riêng gây
  // chồng tiếng, nghe như "reo bừa bãi".

  // Đánh số lượt qua mọi nội dung quyền theo cùng thứ tự với Bàn thư ký.
  const { value: orders } = useHubData("PerformanceOrdersChanged", fetchPerformanceOrders, NO_ORDERS);
  const { value: teams } = useHubData("TeamsChanged", fetchPublicTeams, NO_TEAMS);

  const soThuTu = (() => {
    const quyenEvents = events
      .filter((e) => e.loai === "quyen")
      .sort((a, b) => compareNhomTuoi(a.nhomTuoi, b.nhomTuoi));
    let dem = 0;
    for (const e of quyenEvents) {
      const cuaNoiDungNay = orders
        .filter((o) => o.eventId === e.id)
        .sort((a, b) => a.thuTu - b.thuTu);
      for (const o of cuaNoiDungNay) {
        dem += 1;
        if (
          o.eventId === live.eventId &&
          o.athleteId === live.athleteId &&
          o.teamId === live.teamId
        ) {
          return dem;
        }
      }
    }
    return undefined;
  })();

  useClockTick(() => tinhGiayHienThi(live));
  const hienThi = tinhGiayHienThi(live);
  const mm = Math.floor(hienThi / 60);
  const ss = Math.floor(hienThi % 60);
  const timeLabel = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  const daKetThuc = live.trangThai === "da_ket_thuc";
  const dangThi = live.trangThai === "dang_thi";
  const laDongDoi = Boolean(live.thanhVien && live.thanhVien.length > 0);
  const currentTeam = live.teamId ? teams.find((team) => team.id === live.teamId) : undefined;
  const teamDisplayName =
    currentTeam?.ten ||
    live.performerLabel.replace(/^Đội\s+/i, "").trim() ||
    live.performerLabel;
  const teamInitial = teamDisplayName.trim().charAt(0).toUpperCase() || "Đ";

  type PublicScores = {
    locked: boolean;
    scores: { giamKhaoId: string; diem: number | null }[];
  };
  const [result, setResult] = useState<PublicScores | null>(null);
  const { eventId, athleteId, teamId } = live;
  useEffect(() => {
    const query = new URLSearchParams({ eventId });
    if (athleteId) query.set("athleteId", athleteId);
    if (teamId) query.set("teamId", teamId);
    return watchHubData(
      ["QuyenScoresChanged"],
      () => apiGet<PublicScores>(`/quyen-judge-scores/public?${query}`),
      setResult,
      {
        accepts: (payload) => {
          const key = payload as QuyenScoreLockWire | null;
          return (
            key?.eventId === eventId && key.athleteId === athleteId && key.teamId === teamId
          );
        },
        invalidate: () => setResult(null),
      },
    );
  }, [eventId, athleteId, teamId]);

  const daKhoa = result?.locked ?? false;
  const slots = xepPhieuVaoGhe(result?.scores ?? [], judgePositions, daKhoa);
  const oDiem = slots.map((score) => score?.diem ?? null);

  // getKeptJudgeScoreIndices chỉ nhận mảng ĐẶC (không có null) — nén
  // lại trước khi đưa vào, rồi ánh xạ chỉ số kết quả NGƯỢC LẠI đúng vị
  // trí gốc (0-4) để tô màu đúng ô, không lệch nếu có ô trống ở giữa
  // (VD vị trí 2 chưa gửi điểm nhưng 1,3,4,5 đã có).
  const viTriCoDiem = oDiem
    .map((diem, slotIndex) => ({ diem, slotIndex }))
    .filter((o): o is { diem: number; slotIndex: number } => o.diem !== null);
  const diemTongHop = tinhDiemQuyenTongHop(viTriCoDiem.map((o) => o.diem));
  const chiSoNenGiu = getKeptJudgeScoreIndices(viTriCoDiem.map((o) => o.diem));
  const viTriGocDuocGiu = new Set(
    viTriCoDiem
      .filter((_, compactIndex) => chiSoNenGiu.has(compactIndex))
      .map((o) => o.slotIndex),
  );

  return (
    <div
      className={`${styles.screen} ${styles.quyenScreen} ${
        laDongDoi ? styles.quyenScreenTeam : ""
      }`}
    >
      {header}
      <div className={styles.quyenEvent}>
        {soThuTu && <span className={styles.quyenSoTag}>#{soThuTu}</span>} {live.eventTen}
      </div>
      <div
        className={`${styles.quyenPerformerBig} ${
          laDongDoi ? styles.quyenPerformerBigTeam : ""
        }`}
      >
        <div
          className={`${styles.quyenIdentity} ${
            daKetThuc ? styles.quyenIdentityFinished : ""
          }`}
        >
          {laDongDoi ? (
            <div className={styles.quyenTeamPublicIdentity}>
              <div
                className={styles.quyenTeamLogoPlaceholder}
                aria-label={`Logo đơn vị ${teamDisplayName}`}
              >
                <span className={styles.quyenTeamLogoFallback}>{teamInitial}</span>
                {currentTeam?.logoUrl && (
                  <img
                    className={styles.quyenTeamLogo}
                    src={currentTeam.logoUrl}
                    alt={`Logo ${teamDisplayName}`}
                    onError={(event) => {
                      event.currentTarget.hidden = true;
                    }}
                  />
                )}
              </div>
              <div className={styles.quyenTeamUnitName}>{teamDisplayName}</div>
            </div>
          ) : (
            <>
              <AthleteAvatar
                name={live.performerLabel}
                photoUrl={live.photoUrl}
                fallbackUrl={defaultPortrait(
                  live.gioiTinh,
                  live.athleteId ? `/api/portraits/athletes/${live.athleteId}` : undefined,
                )}
                size={responsiveQuyenAvatarSize()}
              />
              <div
                className={`${styles.quyenInfoBlock} ${
                  daKetThuc ? styles.quyenInfoBlockFinished : ""
                }`}
              >
                <div className={styles.quyenName}>{live.performerLabel}</div>
                <div className={styles.quyenUnit}>{live.performerSub}</div>
              </div>
            </>
          )}

          {daKetThuc && diemTongHop !== null && daKhoa ? (
            <div
              className={`${styles.quyenScore} ${styles.quyenScoreFinished} ${
                laDongDoi ? styles.quyenScoreTeamFinished : ""
              }`}
            >
              {diemTongHop.toFixed(0)}
            </div>
          ) : (
            <>
              {live.trangThai !== "cho_bat_dau" && !daKetThuc && (
                <span className={styles.quyenClock}>{timeLabel}</span>
              )}
              {live.trangThai === "tam_dung" && (
                <span className={styles.quyenStatus}>TẠM DỪNG</span>
              )}
              {live.trangThai === "cho_bat_dau" && (
                <span className={styles.quyenStatus}>SẮP THI ĐẤU</span>
              )}
              {dangThi && <span className={styles.quyenLive}>TRỰC TIẾP</span>}
              {daKetThuc && <span className={styles.quyenStatus}>ĐANG CHỜ KẾT QUẢ</span>}
            </>
          )}
        </div>

        {/* Luôn hiện khung bảng 5 giám định — KHÔNG còn ẩn hẳn lúc chưa
            có điểm nào. Luôn đúng 5 dòng, ĐÚNG VỊ TRÍ (xem oDiem ở
            trên) — dòng nào giám định đó chưa gửi (hoặc vị trí chưa
            được gán ai) thì hiện "-". Chỉ tô vàng/xám (kept/dropped)
            khi đã ĐỦ 5 điểm để tính.
            
            ĐÃ gửi nhưng CHƯA khoá — hiện dấu ✓ xác nhận đã chấm, KHÔNG
            hiện số thật (khán giả cộng lại 5 số sẽ ra đúng tổng, khác
            gì hiện thẳng tổng điểm — ẩn tổng mà vẫn hiện từng điểm thì
            vô nghĩa). Số thật chỉ hiện SAU KHI khoá. */}
        <div className={styles.quyenResultCol}>
          <table className={styles.quyenBangGiamDinh}>
            <thead>
              <tr>
                <th>Giám định</th>
                <th>Điểm</th>
              </tr>
            </thead>
            <tbody>
              {oDiem.map((diem, i) => {
                const duocTinh =
                  diemTongHop !== null && diem !== null && viTriGocDuocGiu.has(i);
                const rowClass =
                  diem === null
                    ? styles.judgeRowPending
                    : !daKhoa
                      ? styles.judgeRowPending
                      : duocTinh
                        ? styles.judgeRowKept
                        : styles.judgeRowDropped;
                const noiDung =
                  diem !== null && daKhoa ? diem.toFixed(0) : slots[i] ? "✓" : "—";
                return (
                  <tr key={i} className={rowClass}>
                    <td className={styles.judgeIndexCell}>{i + 1}</td>
                    <td className={styles.judgeScoreCell}>{noiDung}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/** @format */

import { useEffect, useState } from "react";
import { Play, Pause, Flag, Award, Check, X, Lock, Trophy } from "lucide-react";
import type { LiveQuyenState, LyDoKetThucQuyen } from "../../../types/liveQuyen";
import {
  getQuyenSnapshot,
  subscribeQuyenState,
  tinhThoiGianDaTroi,
} from "../../../lib/realtime/liveQuyenStore";
import {
  getCourtResting,
  subscribeCourtResting,
} from "../../../lib/realtime/courtRestingStore";
import { useHubData } from "../../../lib/realtime/useHubData";
import { turnActions, type TurnCallbacks } from "./quyen/turnActions";
import { tinhDiemQuyenTongHop } from "../../../lib/domain/quyenScoring";
import {
  fetchQuyenScoreLocks,
  lockQuyenScore,
  unlockQuyenScore,
  type QuyenJudgeScoreWire,
} from "../../../lib/api/quyenJudgeScoreApi";
import type { TrongTaiWire } from "../../../lib/api/trongTaiApi";
import type { QuyenItem } from "../types";
import AthleteAvatar from "../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../lib/utils/portrait";
import { LY_DO_KET_THUC_QUYEN_OPTIONS, LY_DO_KET_THUC_QUYEN_LABEL } from "../helpers";
import styles from "../BanThuKy.module.scss";
import QuyenTeamStrip from "./quyen/QuyenTeamStrip";
import QuyenJudgePanel from "./quyen/QuyenJudgePanel";

function locksChanged(payload: unknown) {
  return (payload as { kind?: string } | null)?.kind !== "score";
}

export default function DieuHanhQuyenTab({
  courtId,
  quyenJudgeScores,
  quyenNumbered,
  trongTaiList,
  onLuotXong,
  onThiLai,
  isLastOfEvent,
  onXemTongKet,
}: {
  courtId: string;
  quyenJudgeScores: QuyenJudgeScoreWire[];
  quyenNumbered: QuyenItem[];
  trongTaiList: TrongTaiWire[];
  isLastOfEvent: boolean;
} & TurnCallbacks) {
  const [live, setLive] = useState<LiveQuyenState | null>(() => getQuyenSnapshot(courtId));
  const [savingTurn, setSavingTurn] = useState(false);
  const [dangBoLuotChoBatDau, setDangBoLuotChoBatDau] = useState(false);
  const [, setTick] = useState(0);
  const [lyDo, setLyDo] = useState<LyDoKetThucQuyen>("hoan_thanh");
  const [dangNghi, setDangNghiState] = useState(() => getCourtResting(courtId, "quyen"));

  const { value: locks, refresh: refreshLocks } = useHubData(
    "QuyenScoresChanged",
    fetchQuyenScoreLocks,
    [],
    locksChanged,
  );

  useEffect(() => {
    setLive(getQuyenSnapshot(courtId));
    return subscribeQuyenState(courtId, setLive);
  }, [courtId]);

  useEffect(() => {
    return subscribeCourtResting(courtId, "quyen", setDangNghiState);
  }, [courtId]);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (!live) {
    return (
      <div className={styles.noMatch}>
        {dangNghi ? (
          <p>
            Sân đang được cho nghỉ — nên chọn 1 lượt thi trong danh sách nếu muốn bắt đầu.
          </p>
        ) : (
          <p>
            Chưa có ai đang thi ở khu vực này — sang tab "Lịch thi đấu quyền" và bấm "Bắt đầu"
            ở 1 lượt để đưa vào đây.
          </p>
        )}
      </div>
    );
  }

  const daTroi = tinhThoiGianDaTroi(live);
  const hienThi = live.coGioiHan
    ? Math.max(0, (live.thoiGianGioiHanGiay ?? 0) - daTroi)
    : daTroi;
  const hetGio = live.coGioiHan && hienThi <= 0 && live.trangThai === "dang_thi";
  const dangThi = live.trangThai === "dang_thi";
  const dangTamDung = live.trangThai === "tam_dung";
  const daKetThuc = live.trangThai === "da_ket_thuc";

  // Số thứ tự của ĐÚNG lượt đang điều hành — tra theo eventId +
  // athleteId + teamId (bộ khoá định danh 1 lượt quyền, y hệt cách
  // tra điểm/khoá điểm ở trên), không tra theo courtId vì 1 sân có thể
  // đổi qua nhiều lượt khác nhau theo thời gian.
  const soThuTu = quyenNumbered.find(
    (item) =>
      item.event.id === live.eventId &&
      item.athleteId === live.athleteId &&
      item.teamId === live.teamId,
  )?.so;

  const { boLuotChoBatDau, batDau, tamDung, tiepTuc, ketThuc, xongHan, choThiLai } =
    turnActions({
      live, courtId, savingTurn, setSavingTurn, dangBoLuotChoBatDau,
      setDangBoLuotChoBatDau, refreshLocks, onLuotXong, onThiLai, onXemTongKet,
    });

  const daKhoa = locks.some(
    (l) =>
      l.eventId === live.eventId &&
      l.athleteId === live.athleteId &&
      l.teamId === live.teamId,
  );
  // Chưa khóa thì chỉ tính 5 người đang ngồi vị trí 1-5, giống máy chủ khi khóa điểm.
  // Phiếu của giám định đã được thay không làm thừa hoặc đủ số giả.
  const toGiamDinh = new Set(
    trongTaiList
      .filter((t) => t.courtId === courtId && t.thuTuGiamDinh !== null
        && t.thuTuGiamDinh >= 1 && t.thuTuGiamDinh <= 5)
      .map((t) => t.id),
  );
  const scores = quyenJudgeScores.filter(
    (s) =>
      s.eventId === live.eventId &&
      s.athleteId === live.athleteId &&
      s.teamId === live.teamId &&
      (daKhoa || toGiamDinh.has(s.giamKhaoId)),
  );
  const tongHop = tinhDiemQuyenTongHop(scores.map((s) => s.diem));
  const khoaDiem = () =>
    lockQuyenScore(live.eventId, live.athleteId, live.teamId)
      .then(refreshLocks)
      .catch((err) => window.alert(
        err instanceof Error ? `Chưa khoá được điểm: ${err.message}` : "Khoá điểm thất bại — kiểm tra mạng rồi thử lại.",
      ));
  const moKhoaDiem = () =>
    unlockQuyenScore(live.eventId, live.athleteId, live.teamId)
      .then(refreshLocks)
      .catch(() => window.alert("Mở khoá thất bại — kiểm tra mạng rồi thử lại."));

  const mm = Math.floor(hienThi / 60);
  const ss = Math.floor(hienThi % 60);
  const timeLabel = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;

  const statusLabel = daKetThuc
    ? "Đã kết thúc"
    : dangThi
      ? "Đang thi"
      : dangTamDung
        ? "Tạm dừng"
        : "Chờ bắt đầu";

  const statusClass = daKetThuc
    ? styles.operationStatusDone
    : dangThi
      ? styles.operationStatusLive
      : dangTamDung
        ? styles.operationStatusPaused
        : styles.operationStatusWaiting;

  // Giao diện riêng cho nội dung đồng đội. Chỉ thay cách BỐ TRÍ:
  // roster được đưa ra full-width để 10-15 VĐV vẫn nhìn thấy cùng lúc,
  // còn toàn bộ logic timer / điểm / khoá / kết thúc giữ nguyên.
  const laDongDoi = Boolean(live.teamId);

  return (
    <div className={styles.dieuHanhQuyen}>
      {live.dungDoMayChu && dangTamDung && (
        <p role="alert">
          Máy chủ vừa khởi động lại nên đồng hồ đã tạm dừng. Kiểm tra lượt thi rồi bấm
          "Tiếp tục" hoặc "Kết thúc lượt".
        </p>
      )}
      <div className={styles.operationHeader}>
        <div>
          <span className={styles.sectionEyebrow}>Điều hành quyền</span>
          <h2 className={styles.operationTitle}>
            {soThuTu && <span className={styles.matchNoTag}>#{soThuTu}</span>} {live.eventTen}
          </h2>
          <p className={styles.operationSubline}>
            Theo dõi VĐV, thời gian và điểm của 5 giám định trong cùng một màn hình.
          </p>
        </div>
        <span className={`${styles.operationStatus} ${statusClass}`}>
          <span /> {statusLabel}
        </span>
      </div>

      {laDongDoi && <QuyenTeamStrip live={live} />}

      <div className={`${styles.quyenLayout} ${laDongDoi ? styles.quyenLayoutTeam : ""}`}>
        <QuyenJudgePanel
          courtId={live.courtId}
          trongTaiList={trongTaiList}
          scores={scores}
          daKhoa={daKhoa}
          tongHop={tongHop}
          savingTurn={savingTurn}
          onToggleLock={daKhoa ? moKhoaDiem : khoaDiem}
        />

        <div className={`${styles.quyenMainCol} ${laDongDoi ? styles.quyenMainColTeam : ""}`}>
          {!laDongDoi && (
            <div className={styles.quyenPerformer}>
              <span className={styles.panelEyebrow}>Đang điều hành</span>
              <AthleteAvatar
                name={live.performerLabel}
                photoUrl={live.photoUrl}
                fallbackUrl={defaultPortrait(
                  live.gioiTinh,
                  live.athleteId ? `/api/portraits/athletes/${live.athleteId}` : undefined,
                )}
                size={104}
              />
              <div className={styles.quyenPerformerName}>{live.performerLabel}</div>
              <div className={styles.quyenPerformerSub}>{live.performerSub}</div>
            </div>
          )}

          {/* Giám định có thể gửi đủ điểm (và BTK khoá được) TRƯỚC KHI
              BTK kịp bấm "Kết thúc lượt" — điều kiện gửi điểm chỉ cần
              đủ 30 giây, không bắt buộc phải đã kết thúc. Lỗi thật đã
              gặp: lúc đó khối hiện điểm (nằm trong nhánh daKetThuc bên
              dưới) hoàn toàn không xuất hiện, dù đã khoá xong — BTK
              không thấy điểm ở đâu cả trong cột chính. Thêm khối riêng
              này, hiện NGAY KHI đã khoá, không phụ thuộc đã kết thúc
              hay chưa — luôn thấy được điểm đã chốt ở đúng cột chính,
              dù trận vẫn đang "sống" về mặt đồng hồ. */}
          {daKhoa && tongHop !== null && !daKetThuc && (
            <div className={`${styles.endedBox} ${styles.quyenEndedBox}`}>
              <div className={styles.endedIcon}>
                <Lock size={26} />
              </div>
              <span className={styles.endedLabel}>
                Đã chốt điểm — chưa bấm "Kết thúc lượt"
              </span>
              <strong className={styles.endedScore}>{tongHop.toFixed(2)}</strong>
            </div>
          )}

          {daKetThuc ? (
            <div className={`${styles.endedBox} ${styles.quyenEndedBox}`}>
              <div className={styles.endedIcon}>
                <Award size={28} />
              </div>
              <span className={styles.endedLabel}>
                {live.lyDoKetThuc === "hoan_thanh"
                  ? "Đã hoàn thành lượt thi"
                  : `Đã kết thúc — ${LY_DO_KET_THUC_QUYEN_LABEL[live.lyDoKetThuc!]}`}
              </span>
              {tongHop !== null && daKhoa ? (
                <strong className={styles.endedScore}>{tongHop.toFixed(2)}</strong>
              ) : (
                tongHop !== null && (
                  <span className={styles.quyenWaitingLockNote}>
                    Đã đủ điểm — bấm "Khoá điểm" bên trái để xem kết quả
                  </span>
                )
              )}
              <div className={`${styles.controlBtns} ${styles.quyenEndActions}`}>
                <button
                  className={styles.btnPrimary}
                  disabled={
                    savingTurn ||
                    (live.lyDoKetThuc === "hoan_thanh" && (!daKhoa || tongHop === null))
                  }
                  onClick={() => xongHan(false)}
                >
                  <Check size={16} /> Xong, qua lượt tiếp theo
                </button>
                {isLastOfEvent && (
                  <button
                    className={styles.btnSummary}
                    disabled={
                      savingTurn ||
                      (live.lyDoKetThuc === "hoan_thanh" && (!daKhoa || tongHop === null))
                    }
                    onClick={() => xongHan(true)}
                  >
                    <Trophy size={16} /> Xác nhận, xem tổng kết nội dung
                  </button>
                )}
                <button className={styles.linkBtn} disabled={savingTurn} onClick={choThiLai}>
                  Cho thi lại từ đầu
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.quyenControlPanel}>
              <div className={styles.timerPanel}>
                <span className={styles.timerCaption}>
                  {live.coGioiHan ? "Thời gian còn lại" : "Thời gian đã thi"}
                </span>
                <span className={`${styles.timerBig} ${hetGio ? styles.timerDone : ""}`}>
                  {timeLabel}
                </span>
                <span className={styles.timerSupportText}>
                  {!live.coGioiHan
                    ? "Không giới hạn thời gian · đồng hồ dùng để tham khảo"
                    : hetGio
                      ? "Đã hết thời gian tham chiếu của bài"
                      : `Thời gian tham chiếu: ${live.thoiGianGioiHanGiay ?? 0} giây`}
                </span>
              </div>

              <div className={styles.quyenTimerActions}>
                {live.trangThai === "cho_bat_dau" && (
                  <>
                    <button
                      className={`${styles.timerBtn} ${styles.timerBtnPrimary}`}
                      disabled={savingTurn || dangBoLuotChoBatDau}
                      onClick={batDau}
                    >
                      <Play size={16} /> Bắt đầu lượt thi
                    </button>
                    <button
                      className={styles.dropMatchBtn}
                      onClick={boLuotChoBatDau}
                      disabled={savingTurn || dangBoLuotChoBatDau}
                      title="Gỡ lượt này khỏi sân, cho sân nghỉ"
                    >
                      <X size={15} />{" "}
                      {dangBoLuotChoBatDau ? "Đang bỏ..." : "Bỏ, cho sân nghỉ"}
                    </button>
                  </>
                )}
                {dangThi && (
                  <button
                    className={styles.timerBtn}
                    disabled={savingTurn || dangBoLuotChoBatDau}
                    onClick={tamDung}
                  >
                    <Pause size={16} /> Tạm dừng đồng hồ
                  </button>
                )}
                {dangTamDung && (
                  <button
                    className={`${styles.timerBtn} ${styles.timerBtnPrimary}`}
                    disabled={savingTurn || dangBoLuotChoBatDau}
                    onClick={tiepTuc}
                  >
                    <Play size={16} /> Tiếp tục
                  </button>
                )}
              </div>

              {/* TRƯỚC ĐÂY 2 bước tách rời: bấm nút đỏ "Kết thúc lượt" chỉ
                  MỞ form chọn lý do (chưa đổi trangThai gì cả) — rồi mới
                  bấm tiếp "Xác nhận kết thúc" mới THẬT SỰ kết thúc. Khoảng
                  hở giữa 2 lần bấm đó (lúc BTK đang chọn lý do) đồng hồ
                  vẫn âm thầm chạy tiếp vì trangThai vẫn là "dang_thi" —
                  đúng lỗi đã gặp: bấm "kết thúc" mà đồng hồ chưa dừng
                  ngay. Giờ gộp lại đúng 1 bước: lý do LUÔN hiện sẵn, bấm
                  "Kết thúc lượt" (đã đổi tên từ "Xác nhận kết thúc") là
                  kết thúc NGAY LẬP TỨC — không còn khoảng hở nào giữa 2
                  lần bấm nữa. */}
              <div className={`${styles.settingsForm} ${styles.endFlowCard}`}>
                <label className={styles.reasonRow}>
                  <span>Lý do</span>
                  <select
                    value={lyDo}
                    onChange={(e) => setLyDo(e.target.value as LyDoKetThucQuyen)}
                  >
                    {LY_DO_KET_THUC_QUYEN_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className={`${styles.btnDangerBig} ${styles.quyenFinishBtn}`}
                  disabled={savingTurn || dangBoLuotChoBatDau}
                  onClick={() => ketThuc(lyDo)}
                >
                  <Flag size={18} /> Kết thúc lượt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

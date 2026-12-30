/** @format */

import { useEffect, useState } from "react";
import { Play, Pause, Flag, Award, Check, X, Lock, RotateCcw, Trophy } from "lucide-react";
import type { LiveQuyenState, LyDoKetThucQuyen } from "../../../types/liveQuyen";
import {
  getQuyenSnapshot,
  subscribeQuyenState,
  tinhGiayHienThi,
} from "../../../lib/realtime/liveQuyenStore";
import {
  getCourtResting,
  subscribeCourtResting,
} from "../../../lib/realtime/courtRestingStore";
import { useClockTick } from "../../../lib/realtime/useClockTick";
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
import { LY_DO_KET_THUC_QUYEN_OPTIONS, LY_DO_KET_THUC_QUYEN_LABEL } from "../helpers";
import styles from "../BanThuKy.module.scss";
import nut from "./doiKhang/DieuHanhDoiKhang.module.scss";
import QuyenPerformer from "./quyen/QuyenPerformer";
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
  daXacNhanXong,
  onXemTongKet,
}: {
  courtId: string;
  quyenJudgeScores: QuyenJudgeScoreWire[];
  quyenNumbered: QuyenItem[];
  trongTaiList: TrongTaiWire[];
  isLastOfEvent: boolean;
  daXacNhanXong: (live: LiveQuyenState) => boolean;
} & TurnCallbacks) {
  const [live, setLive] = useState<LiveQuyenState | null>(() => getQuyenSnapshot(courtId));
  const [savingTurn, setSavingTurn] = useState(false);
  const [dangBoLuotChoBatDau, setDangBoLuotChoBatDau] = useState(false);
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

  useClockTick(() => (live ? tinhGiayHienThi(live) : 0));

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

  const hienThi = tinhGiayHienThi(live);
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
  const moKhoaDiem = () => {
    if (
      daXacNhanXong(live) &&
      !window.confirm(
        "Lượt này đã xác nhận xong. Mở khoá thì điểm và huy chương của lượt này tạm rời bảng xếp hạng, cho đến khi khoá điểm và bấm Xong lần nữa. Vẫn mở khoá?",
      )
    )
      return;
    void unlockQuyenScore(live.eventId, live.athleteId, live.teamId)
      .then(refreshLocks)
      .catch((err) => window.alert(
        err instanceof Error ? `Chưa mở khoá được: ${err.message}` : "Mở khoá thất bại — kiểm tra mạng rồi thử lại.",
      ));
  };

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

  const busy = savingTurn || dangBoLuotChoBatDau;
  // Hoàn thành bình thường thì phải khoá đủ 5 điểm mới được qua lượt.
  const chuaChot =
    savingTurn ||
    (live.lyDoKetThuc === "hoan_thanh" && (!daKhoa || tongHop === null));

  return (
    <div className={nut.dieuHanh}>
      {live.dungDoMayChu && dangTamDung && (
        <p role="alert" className={nut.alert}>
          Máy chủ vừa khởi động lại nên đồng hồ đã tạm dừng. Kiểm tra lượt thi rồi bấm
          "Tiếp tục" hoặc "Kết thúc lượt".
        </p>
      )}
      <div className={nut.matchMeta}>
        {soThuTu && <span className={nut.matchNoTag}>#{soThuTu}</span>}
        <strong>{live.eventTen}</strong>
        <span>{statusLabel}</span>
      </div>

      <QuyenPerformer live={live} />

      <div className={styles.quyenLayout}>
        <section className={styles.quyenControlPanel} aria-label="Đồng hồ và kết thúc lượt">
          {daKetThuc ? (
            <div className={nut.endedBox}>
              <Award size={28} />
              <strong className={styles.endedLabel}>
                {live.lyDoKetThuc === "hoan_thanh"
                  ? "Đã hoàn thành lượt thi"
                  : `Đã kết thúc: ${LY_DO_KET_THUC_QUYEN_LABEL[live.lyDoKetThuc!]}`}
              </strong>
              {tongHop !== null &&
                (daKhoa ? (
                  <strong className={styles.endedScore}>{tongHop.toFixed(2)}</strong>
                ) : (
                  <p className={nut.endedReason}>
                    Đã đủ điểm. Bấm "Khoá điểm" ở bảng giám định để xem kết quả.
                  </p>
                ))}
              {tongHop === null && live.lyDoKetThuc === "hoan_thanh" && (
                <p className={nut.endedReason}>Chờ đủ 5 điểm giám định rồi khoá điểm.</p>
              )}
              <button
                className={nut.mainBtnGo}
                disabled={chuaChot}
                onClick={() => xongHan(false)}
              >
                <Check size={18} /> Xong, qua lượt tiếp theo
              </button>
              {isLastOfEvent && (
                <button
                  className={nut.btnSummary}
                  disabled={chuaChot}
                  onClick={() => xongHan(true)}
                >
                  <Trophy size={16} /> Xác nhận, xem tổng kết nội dung
                </button>
              )}
              <button className={nut.linkBtn} disabled={savingTurn} onClick={choThiLai}>
                <RotateCcw size={13} /> Cho thi lại từ đầu
              </button>
            </div>
          ) : (
            <>
              <div className={styles.quyenClock}>
                <span>{live.coGioiHan ? "Thời gian còn lại" : "Thời gian đã thi"}</span>
                <strong className={`${nut.timerBig} ${hetGio ? nut.timerDone : ""}`}>
                  {timeLabel}
                </strong>
                <span>
                  {!live.coGioiHan
                    ? "Bài không giới hạn thời gian"
                    : hetGio
                      ? "Đã hết thời gian của bài"
                      : `Thời gian của bài: ${live.thoiGianGioiHanGiay ?? 0} giây`}
                </span>
              </div>

              {/* Giám định có thể gửi đủ điểm và BTK khoá được trước khi bấm
                  "Kết thúc lượt": hiện ngay điểm đã chốt, không đợi kết thúc. */}
              {daKhoa && tongHop !== null && (
                <p className={styles.lockedNote}>
                  <Lock size={16} /> Đã chốt điểm <strong>{tongHop.toFixed(2)}</strong>, chưa
                  kết thúc lượt
                </p>
              )}

              {live.trangThai === "cho_bat_dau" && (
                <button className={nut.mainBtnGo} disabled={busy} onClick={batDau}>
                  <Play size={18} /> Bắt đầu lượt thi
                </button>
              )}
              {dangThi && (
                <button className={nut.mainBtnPause} disabled={busy} onClick={tamDung}>
                  <Pause size={18} /> Tạm dừng đồng hồ
                </button>
              )}
              {dangTamDung && (
                <button className={nut.mainBtnGo} disabled={busy} onClick={tiepTuc}>
                  <Play size={18} /> Tiếp tục
                </button>
              )}

              {/* Bấm là kết thúc ngay, đồng hồ dừng luôn, nên lý do chọn sẵn từ trước. */}
              <div className={styles.endFlow}>
                <label className={styles.field}>
                  <span>Lý do kết thúc</span>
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
                  className={
                    live.trangThai === "cho_bat_dau" ? nut.sideBtnDanger : styles.btnPrimary
                  }
                  disabled={busy}
                  onClick={() => ketThuc(lyDo)}
                >
                  <Flag size={16} /> Kết thúc lượt
                </button>
              </div>
              {live.trangThai === "cho_bat_dau" && (
                <button
                  className={nut.sideBtn}
                  onClick={boLuotChoBatDau}
                  disabled={busy}
                  title="Gỡ lượt này khỏi sân, cho sân nghỉ"
                >
                  <X size={16} /> {dangBoLuotChoBatDau ? "Đang bỏ..." : "Bỏ, cho sân nghỉ"}
                </button>
              )}
            </>
          )}
        </section>

        <QuyenJudgePanel
          courtId={live.courtId}
          trongTaiList={trongTaiList}
          scores={scores}
          daKhoa={daKhoa}
          tongHop={tongHop}
          savingTurn={savingTurn}
          onToggleLock={daKhoa ? moKhoaDiem : khoaDiem}
        />
      </div>
    </div>
  );
}

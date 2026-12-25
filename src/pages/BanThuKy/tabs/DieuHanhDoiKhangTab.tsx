/** @format */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Flag,
  Play,
  Pause,
  SkipForward,
  Settings,
  RotateCcw,
  Award,
  Check,
  X,
  Siren,
  Trophy,
} from "lucide-react";
import type { LiveMatchState, LyDoKetThuc, Match } from "../../../types";
import {
  getMatchSnapshot,
  isPressStorageDelayed,
  subscribePressStorage,
  subscribeMatchState,
  formatMmSs,
} from "../../../lib/realtime/liveMatchStore";
import {
  usePressedLights,
  toPositionedPresses,
} from "../../../lib/realtime/usePressedLights";
import type { TrongTaiWire } from "../../../lib/api/trongTaiApi";
import MatchLogPanel from "../../../components/MatchLogPanel/MatchLogPanel";
import LiveLightsPanel from "../../../components/LiveLightsPanel/LiveLightsPanel";
import { LY_DO_OPTIONS } from "../helpers";
import RecoveryScreen from "./RecoveryScreen";
import styles from "../BanThuKy.module.scss";
import { useCombatScore } from "./doiKhang/useCombatScore";
import { useCombatClock } from "./doiKhang/useCombatClock";
import CombatCorner from "./doiKhang/CombatCorner";
import CombatSettingsModal from "./doiKhang/CombatSettingsModal";

import { medicalActions } from "./doiKhang/medicalActions";
import { nhanVong } from "./doiKhang/scheduleStatus";

export default function DieuHanhDoiKhangTab({
  match,
  trongTaiList,
  eventTen,
  so,
  athleteName,
  athleteTeam,
  onEndMatch,
  isLastMatchOfEvent,
  onEndMatchAndShowSummary,
  onGoTranChoBatDau,
  dangGoTranChoBatDau,
  choPhepHiepPhu,
  cuaSoDongThuanGiay,
}: {
  match: Match;
  trongTaiList: TrongTaiWire[];
  eventTen: string;
  so: number | undefined;
  athleteName: (id: string | null) => string | null;
  athleteTeam: (id: string | null) => string;
  onEndMatch: (lyDo: LyDoKetThuc, thang: "do" | "xanh") => void | Promise<void>;
  isLastMatchOfEvent: boolean;
  onEndMatchAndShowSummary: (
    lyDo: LyDoKetThuc,
    thang: "do" | "xanh",
  ) => void | Promise<void>;
  onGoTranChoBatDau: () => void | Promise<void>;
  dangGoTranChoBatDau: boolean;
  choPhepHiepPhu: boolean;
  cuaSoDongThuanGiay: number;
}) {
  const courtId = match.courtId!;
  const [live, setLive] = useState<LiveMatchState | null>(() => {
    const state = getMatchSnapshot(courtId);
    return state?.matchId === match.id ? state : null;
  });
  const storageDelayed = useSyncExternalStore(
    subscribePressStorage,
    () => isPressStorageDelayed(courtId),
  );
  const pressed = usePressedLights(courtId, cuaSoDongThuanGiay);

  // id -> thuTuGiamDinh (1-5) — xem đúng comment ở toPositionedPresses
  // (usePressedLights.ts): việc bấm đèn chỉ gửi kèm giamDinhId, số thứ
  // tự phải tự khớp riêng qua dữ liệu Trọng tài. Trang này trước giờ
  // gọi thẳng presses.map(p => p.diem) vào LightBoxes — coi "thứ tự
  // đang bấm" là "vị trí giám định", sai y hệt lỗi đã sửa bên màn hình
  // công khai.
  const judgePositions = useMemo(() => {
    const map: Record<string, number> = {};
    for (const judge of trongTaiList) {
      if (judge.courtId === courtId && judge.thuTuGiamDinh !== null) {
        map[judge.id] = judge.thuTuGiamDinh;
      }
    }
    return map;
  }, [trongTaiList, courtId]);

  const [showEndFlow, setShowEndFlow] = useState(false);
  const [lyDo, setLyDo] = useState<LyDoKetThuc>("thang_diem");
  const [showSettings, setShowSettings] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  useEffect(() => {
    const receive = (state: LiveMatchState | null) =>
      setLive(state?.matchId === match.id ? state : null);
    receive(getMatchSnapshot(courtId));
    return subscribeMatchState(courtId, receive);
  }, [courtId, match.id]);
  useEffect(() => {
    if (live) {
      setShowRecovery(false);
      return;
    }
    const t = setTimeout(() => setShowRecovery(true), 2000);
    return () => clearTimeout(t);
  }, [live, courtId]);

  const score = useCombatScore(live);
  const { patch, writeError, restartMatch } = score;
  const {
    remaining,
    dangChay,
    dangNghi,
    coTheGoiYTe,
    laHiepCuoi,
    dangHiepPhu,
    hetGio,
    dangYTe,
    yTeConLaiGiay,
    yTeHetGio,
    batDauHiep,
    tamDung,
    tiepTuc,
    ketThucHiep,
  } = useCombatClock(live, choPhepHiepPhu, patch);

  if (!live) {
    if (!showRecovery)
      return <p className={styles.hint}>Đang khởi tạo trận...</p>;
    return (
      <RecoveryScreen
        match={match}
        eventTen={eventTen}
        athleteName={athleteName}
        athleteTeam={athleteTeam}
      />
    );
  }

  const { goiYTe, vdvOnTiepTuc, huyGoiYTe, xinThuaTrongYTe } =
    medicalActions(live, patch);

  const daKetThuc = live.trangThai === "da_ket_thuc";

  const confirmWinner = (thang: "do" | "xanh") => {
    patch({ trangThai: "da_ket_thuc", nguoiThang: thang, lyDoKetThuc: lyDo });
    setShowEndFlow(false);
  };
  const confirmFinish = () => {
    if (live.nguoiThang) onEndMatch(live.lyDoKetThuc ?? lyDo, live.nguoiThang);
  };
  const confirmFinishAndShowSummary = () => {
    if (live.nguoiThang)
      onEndMatchAndShowSummary(live.lyDoKetThuc ?? lyDo, live.nguoiThang);
  };
  const huyKetThuc = () =>
    patch({ trangThai: "tam_dung", nguoiThang: null, lyDoKetThuc: undefined });

  return (
    <div className={styles.dieuHanh}>
      {storageDelayed && (
        <p role="alert">
          Máy chủ đang thử lưu lại vào cơ sở dữ liệu. Giữ máy chủ chạy, không bấm lại đòn đã
          ghi điểm. Vẫn tạm dừng được trận. Chờ thông báo này biến mất rồi mới bấm Tiếp tục
          hoặc chốt trận.
        </p>
      )}
      {writeError && <p role="alert">{writeError}</p>}
      {live.dungDoMayChu && live.trangThai === "tam_dung" && (
        <p role="alert">
          Máy chủ vừa khởi động lại nên trận đã tạm dừng, thời gian và điểm được giữ
          nguyên. Kiểm tra sân rồi bấm "Tiếp tục".
        </p>
      )}
      <div className={styles.matchMeta}>
        {so && <span className={styles.matchNoTag}>#{so}</span>} {eventTen} -{" "}
        {nhanVong(match.vong)}
      </div>

      <div
        className={`${styles.scoreBoardBig} ${dangYTe ? styles.scoreBoardKhoaYTe : ""}`}>
        <CombatCorner
          side="do"
          live={live}
          name={athleteName(match.athleteRedId)}
          team={athleteTeam(match.athleteRedId)}
          presses={toPositionedPresses(pressed.do, judgePositions)}
          score={score}
          coTheGoiYTe={coTheGoiYTe}
          goiYTe={goiYTe}
        />

        <div className={styles.timerCol}>
          {dangYTe ? (
            <div className={styles.yTeBox}>
              <Siren size={28} />
              <span className={styles.endedLabel}>
                Y tế đang can thiệp — {live.dangGoiYTe === "do" ? "ĐỎ" : "XANH"}
              </span>
              <span
                className={`${styles.timerBig} ${yTeHetGio ? styles.timerDone : ""}`}>
                {formatMmSs(yTeConLaiGiay)}
              </span>
              <div className={styles.yTeControlBtns}>
                <button className={styles.btnPrimary} onClick={vdvOnTiepTuc}>
                  <Check size={16} /> VĐV đã ổn, tiếp tục
                </button>
                <button
                  className={styles.yTeSurrenderBtn}
                  onClick={xinThuaTrongYTe}>
                  <Flag size={15} /> VĐV xin thua, xử thua luôn
                </button>
                <button className={styles.linkBtn} onClick={huyGoiYTe}>
                  Gọi nhầm, huỷ
                </button>
              </div>
            </div>
          ) : daKetThuc ? (
            <div className={styles.endedBox}>
              <Award size={28} />
              <span className={styles.endedLabel}>Đã có người thắng</span>
              <div
                className={`${styles.controlBtns} ${
                  isLastMatchOfEvent ? styles.summaryControlBtns : ""
                }`}>
                <button className={styles.btnPrimary} onClick={confirmFinish}>
                  <Check size={16} /> Xác nhận, qua trận tiếp theo
                </button>
                {isLastMatchOfEvent && (
                  <button
                    className={styles.btnSummary}
                    onClick={confirmFinishAndShowSummary}>
                    <Trophy size={16} /> Xác nhận, xem tổng kết nội dung
                  </button>
                )}
                <button className={styles.linkBtn} onClick={huyKetThuc}>
                  Bấm nhầm, chọn lại
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.hiepRow}>
                <span className={styles.hiep}>
                  {live.hiepHienTai === 0
                    ? "Chưa bắt đầu"
                    : dangNghi
                      ? `Nghỉ giữa hiệp ${live.hiepHienTai}`
                      : dangHiepPhu
                        ? "Hiệp phụ — Điểm vàng"
                        : `Hiệp ${live.hiepHienTai}/${live.tongSoHiep}`}
                </span>
                {live.trangThai === "cho_bat_dau" && (
                  <button
                    className={styles.settingsBtn}
                    onClick={() => setShowSettings(true)}
                    aria-label="Cài đặt trận">
                    <Settings size={14} />
                  </button>
                )}
              </div>
              <span
                className={`${styles.timerBig} ${hetGio ? styles.timerDone : ""}`}>
                {formatMmSs(remaining)}
              </span>
              {live.trangThai === "cho_bat_dau" && (
                <div className={styles.timerBtnRow}>
                  <button className={styles.timerBtn} onClick={batDauHiep}>
                    <Play size={15} /> Bắt đầu hiệp 1
                  </button>
                  <button
                    className={styles.dropMatchBtn}
                    onClick={onGoTranChoBatDau}
                    disabled={dangGoTranChoBatDau}
                    title="Gỡ trận này khỏi sân, cho sân nghỉ">
                    <X size={15} />{" "}
                    {dangGoTranChoBatDau ? "Đang bỏ..." : "Bỏ, cho sân nghỉ"}
                  </button>
                </div>
              )}
              {dangChay && !hetGio && (
                <div className={styles.timerBtnRow}>
                  <button className={styles.timerBtn} onClick={tamDung}>
                    <Pause size={15} />
                  </button>
                  <button className={styles.timerBtn} onClick={ketThucHiep}>
                    <SkipForward size={15} />
                  </button>
                </div>
              )}
              {live.trangThai === "tam_dung" &&
                // Trạng thái "tam_dung" dùng chung cho 2 việc: (1) BTK bấm
                // tạm dừng thật sự giữa hiệp (còn giờ), và (2) hết giờ
                // hiệp CUỐI, đang chờ BTK chọn người thắng bên dưới (giờ
                // đã về 0 — patch trong ketThucHiep() set thoiGianConLaiGiay
                // = 0 đúng lúc này). Trước đây chỉ so laHiepCuoi (luôn
                // đúng ở hiệp cuối, kể cả lúc CÒN GIỜ), lỡ ẩn mất nút
                // "Tiếp tục" cả khi BTK tạm dừng thật sự giữa hiệp cuối —
                // đúng lỗi đã gặp. So thẳng theo giờ còn lại mới đúng: hết
                // giờ (=0) mới ẩn, còn giờ thì hiệp nào cũng phải tiếp tục
                // được.
                !(laHiepCuoi && live.thoiGianConLaiGiay <= 0) && (
                  <button className={styles.timerBtn} onClick={tiepTuc}>
                    <Play size={15} /> Tiếp tục
                  </button>
                )}
              {dangNghi && (
                <button className={styles.timerBtn} onClick={batDauHiep}>
                  <Play size={15} />{" "}
                  {live.hiepHienTai + 1 > live.tongSoHiep
                    ? "Bắt đầu hiệp phụ (Điểm vàng)"
                    : `Bắt đầu hiệp ${live.hiepHienTai + 1}`}
                </button>
              )}
              {hetGio && dangChay && (
                <button className={styles.timerBtn} onClick={ketThucHiep}>
                  <SkipForward size={15} /> Hết giờ
                </button>
              )}
              <button className={styles.restartBtn} onClick={restartMatch}>
                <RotateCcw size={13} /> Đấu lại từ đầu
              </button>
            </>
          )}
        </div>

        <CombatCorner
          side="xanh"
          live={live}
          name={athleteName(match.athleteBlueId)}
          team={athleteTeam(match.athleteBlueId)}
          presses={toPositionedPresses(pressed.xanh, judgePositions)}
          score={score}
          coTheGoiYTe={coTheGoiYTe}
          goiYTe={goiYTe}
        />
      </div>

      <LiveLightsPanel
        courtId={courtId}
        displayDurationSeconds={cuaSoDongThuanGiay}
      />

      {!daKetThuc && (
        <div className={styles.controls}>
          {!showEndFlow ? (
            <button
              className={styles.btnDangerBig}
              onClick={() => setShowEndFlow(true)}>
              <Flag size={18} /> Kết thúc trận
            </button>
          ) : (
            <>
              <label className={styles.reasonRow}>
                <span>Lý do</span>
                <select
                  value={lyDo}
                  onChange={(e) => setLyDo(e.target.value as LyDoKetThuc)}>
                  {LY_DO_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className={styles.controlBtns}>
                <button
                  className={styles.pickDoBig}
                  onClick={() => confirmWinner("do")}>
                  Đỏ thắng
                </button>
                <button
                  className={styles.pickXanhBig}
                  onClick={() => confirmWinner("xanh")}>
                  Xanh thắng
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <MatchLogPanel courtId={courtId} />

      {showSettings && (
        <CombatSettingsModal
          live={live}
          courtId={courtId}
          patch={patch}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

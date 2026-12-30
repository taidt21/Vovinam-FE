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
  hasBrokenPress,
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
import { nhanLyDo } from "../helpers";
import RecoveryScreen from "./RecoveryScreen";
import styles from "./doiKhang/DieuHanhDoiKhang.module.scss";
import { useCombatScore } from "./doiKhang/useCombatScore";
import { useCombatClock } from "./doiKhang/useCombatClock";
import CombatCorner from "./doiKhang/CombatCorner";
import EndMatchModal from "./doiKhang/EndMatchModal";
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
  onEndMatch: (lyDo: LyDoKetThuc, thang: "do" | "xanh" | null, live: LiveMatchState) => void | Promise<void>;
  isLastMatchOfEvent: (coNguoiThang: boolean) => boolean;
  onEndMatchAndShowSummary: (
    lyDo: LyDoKetThuc,
    thang: "do" | "xanh" | null,
    live: LiveMatchState,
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
  const pressBroken = useSyncExternalStore(subscribePressStorage, () => hasBrokenPress(courtId));
  const pressed = usePressedLights(courtId, cuaSoDongThuanGiay);

  // id -> thuTuGiamDinh (1-5) — xem đúng comment ở toPositionedPresses
  // (usePressedLights.ts): việc bấm đèn chỉ gửi kèm giamDinhId, số thứ
  // tự phải tự khớp riêng qua dữ liệu Trọng tài.
  const { judgePositions, judgeNames } = useMemo(() => {
    const map: Record<string, number> = {};
    const names: (string | undefined)[] = Array(5).fill(undefined);
    for (const judge of trongTaiList) {
      if (judge.courtId === courtId && judge.thuTuGiamDinh !== null) {
        map[judge.id] = judge.thuTuGiamDinh;
        names[judge.thuTuGiamDinh - 1] = judge.hoTen;
      }
    }
    return { judgePositions: map, judgeNames: names };
  }, [trongTaiList, courtId]);

  const [showEndFlow, setShowEndFlow] = useState(false);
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
    choPhieuGiay,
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
  const choBatDau = live.trangThai === "cho_bat_dau";
  // Hết giờ hiệp cuối mà chưa phân thắng bại: không còn gì để tiếp tục, chỉ còn chọn người thắng.
  const choChonThang =
    live.trangThai === "tam_dung" && laHiepCuoi && live.thoiGianConLaiGiay <= 0;

  const confirmWinner = (thang: "do" | "xanh" | null, lyDo: LyDoKetThuc) => {
    patch({ trangThai: "da_ket_thuc", nguoiThang: thang, lyDoKetThuc: lyDo });
    setShowEndFlow(false);
  };
  const lyDo = live.lyDoKetThuc ?? "thang_diem";
  const confirmFinish = () => onEndMatch(lyDo, live.nguoiThang, live);
  const confirmFinishAndShowSummary = () => onEndMatchAndShowSummary(lyDo, live.nguoiThang, live);
  const huyKetThuc = () =>
    patch({ trangThai: "tam_dung", nguoiThang: null, lyDoKetThuc: undefined });

  const goc = (side: "do" | "xanh") => {
    const id = side === "do" ? match.athleteRedId : match.athleteBlueId;
    return (
      <CombatCorner
        side={side}
        live={live}
        name={athleteName(id)}
        team={athleteTeam(id)}
        controls={{
          presses: toPositionedPresses(pressed[side], judgePositions),
          judges: judgeNames,
          score,
          coTheGoiYTe,
          goiYTe,
        }}
      />
    );
  };

  return (
    <div className={styles.dieuHanh}>
      {storageDelayed && (
        <p role="alert" className={styles.alert}>
          Máy chủ đang thử lưu lại vào cơ sở dữ liệu. Giữ máy chủ chạy, không bấm lại đòn đã
          ghi điểm. Vẫn tạm dừng được trận. Chờ thông báo này biến mất rồi mới bấm Tiếp tục
          hoặc chốt trận.
        </p>
      )}
      {pressBroken && (
        <p role="alert" className={styles.alert}>
          Có phiếu chấm từ trước lúc máy chủ dừng không ghi lại được. Hãy đối chiếu tỷ số với
          giám định trước khi thi tiếp.
        </p>
      )}
      {writeError && (
        <p role="alert" className={styles.alert}>
          {writeError}
        </p>
      )}
      {live.dungDoMayChu && live.trangThai === "tam_dung" && (
        <p role="alert" className={styles.alert}>
          Máy chủ vừa khởi động lại nên trận đã tạm dừng, thời gian và điểm được giữ
          nguyên. Kiểm tra sân rồi bấm "Tiếp tục".
        </p>
      )}
      <div className={styles.matchMeta}>
        {so && <span className={styles.matchNoTag}>#{so}</span>}
        <strong>{eventTen}</strong>
        <span>{nhanVong(match.vong)}</span>
      </div>

      <div
        className={`${styles.scoreBoardBig} ${dangYTe ? styles.scoreBoardKhoaYTe : ""}`}>
        {goc("do")}

        <div className={styles.timerCol}>
          {dangYTe ? (
            <div className={styles.yTeBox}>
              <span
                className={
                  live.dangGoiYTe === "do" ? styles.sideTagDo : styles.sideTagXanh
                }>
                <Siren size={16} /> Y tế: {live.dangGoiYTe === "do" ? "ĐỎ" : "XANH"}
              </span>
              <span
                className={`${styles.timerBig} ${yTeHetGio ? styles.timerDone : ""}`}>
                {formatMmSs(yTeConLaiGiay)}
              </span>
              <button className={styles.mainBtnGo} onClick={vdvOnTiepTuc}>
                <Check size={18} /> VĐV đã ổn
              </button>
              <button className={styles.yTeSurrenderBtn} onClick={xinThuaTrongYTe}>
                <Flag size={16} /> VĐV xin thua
              </button>
              <button className={styles.linkBtn} onClick={huyGoiYTe}>
                Gọi nhầm, huỷ
              </button>
            </div>
          ) : daKetThuc ? (
            <div className={styles.endedBox}>
              <Award size={28} />
              <span
                className={
                  live.nguoiThang === "do"
                    ? styles.sideTagDo
                    : live.nguoiThang === "xanh" ? styles.sideTagXanh : styles.sideTagNone
                }>
                {live.nguoiThang === "do"
                  ? "ĐỎ THẮNG"
                  : live.nguoiThang === "xanh" ? "XANH THẮNG" : "KHÔNG AI THẮNG"}
              </span>
              <p className={styles.endedReason}>{nhanLyDo(lyDo)}</p>
              <button className={styles.mainBtnGo} onClick={confirmFinish} disabled={choPhieuGiay > 0}>
                {choPhieuGiay > 0 ? `Chờ phiếu bổ sung (${choPhieuGiay}s)` : <><Check size={18} /> Chốt, qua trận tiếp</>}
              </button>
              {isLastMatchOfEvent(!!live.nguoiThang) && (
                <button
                  className={styles.btnSummary}
                  disabled={choPhieuGiay > 0}
                  onClick={confirmFinishAndShowSummary}>
                  <Trophy size={16} /> Chốt, xem tổng kết
                </button>
              )}
              <button className={styles.linkBtn} onClick={huyKetThuc} disabled={choPhieuGiay > 0}>
                Bấm nhầm, chọn lại
              </button>
            </div>
          ) : (
            <>
              <div className={styles.hiepRow}>
                <span
                  className={`${styles.hiep} ${dangHiepPhu ? styles.hiepPhu : ""}`}>
                  {live.hiepHienTai === 0
                    ? "Chưa bắt đầu"
                    : dangNghi
                      ? `Nghỉ sau hiệp ${live.hiepHienTai}`
                      : dangHiepPhu
                        ? "Hiệp phụ, điểm vàng"
                        : `Hiệp ${live.hiepHienTai}/${live.tongSoHiep}`}
                </span>
                {live.trangThai === "tam_dung" && !choChonThang && (
                  <span className={styles.pausedTag}>Tạm dừng</span>
                )}
                {choBatDau && (
                  <button
                    className={styles.settingsBtn}
                    onClick={() => setShowSettings(true)}>
                    <Settings size={15} /> Cài đặt
                  </button>
                )}
              </div>
              <span
                className={`${styles.timerBig} ${
                  hetGio || choChonThang
                    ? styles.timerDone
                    : dangChay && remaining <= 10
                      ? styles.timerLow
                      : ""
                }`}>
                {formatMmSs(remaining)}
              </span>

              {choBatDau && (
                <button className={styles.mainBtnGo} onClick={batDauHiep}>
                  <Play size={18} /> Bắt đầu hiệp 1
                </button>
              )}
              {dangChay && !hetGio && (
                <button className={styles.mainBtnPause} onClick={tamDung}>
                  <Pause size={18} /> Tạm dừng
                </button>
              )}
              {live.trangThai === "tam_dung" && !choChonThang && (
                <button className={styles.mainBtnGo} onClick={tiepTuc}>
                  <Play size={18} /> Tiếp tục
                </button>
              )}
              {dangNghi && (
                <button className={styles.mainBtnGo} onClick={batDauHiep}>
                  <Play size={18} />{" "}
                  {live.hiepHienTai + 1 > live.tongSoHiep
                    ? "Bắt đầu hiệp phụ"
                    : `Bắt đầu hiệp ${live.hiepHienTai + 1}`}
                </button>
              )}
              {choChonThang && (
                <button
                  className={styles.mainBtnGo}
                  onClick={() => setShowEndFlow(true)}>
                  <Award size={18} /> Chọn người thắng
                </button>
              )}

              <div className={styles.sideBtns}>
                {choBatDau && (
                  <button
                    className={styles.sideBtn}
                    onClick={onGoTranChoBatDau}
                    disabled={dangGoTranChoBatDau}
                    title="Gỡ trận này khỏi sân, cho sân nghỉ">
                    <X size={16} />{" "}
                    {dangGoTranChoBatDau ? "Đang bỏ..." : "Bỏ, cho sân nghỉ"}
                  </button>
                )}
                {dangChay && (
                  <button className={styles.sideBtn} onClick={ketThucHiep}>
                    <SkipForward size={16} /> Kết thúc hiệp
                  </button>
                )}
                {!choChonThang && (
                  <button
                    className={styles.sideBtnDanger}
                    onClick={() => setShowEndFlow(true)}>
                    <Flag size={16} /> Kết thúc trận
                  </button>
                )}
              </div>
              <button className={styles.linkBtn} onClick={restartMatch}>
                <RotateCcw size={13} /> Đấu lại từ đầu
              </button>
            </>
          )}
        </div>

        {goc("xanh")}
      </div>

      <MatchLogPanel courtId={courtId} />

      {showEndFlow && !daKetThuc && !dangYTe && (
        <EndMatchModal
          live={live}
          tenDo={athleteName(match.athleteRedId) ?? "—"}
          tenXanh={athleteName(match.athleteBlueId) ?? "—"}
          onPick={confirmWinner}
          onClose={() => setShowEndFlow(false)}
        />
      )}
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

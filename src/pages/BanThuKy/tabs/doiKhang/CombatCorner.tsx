/** @format */

import { Minus, Plus, Undo2, Award, Siren, AlertTriangle } from "lucide-react";
import type { LiveMatchState } from "../../../../types";
import AthleteAvatar from "../../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../../lib/utils/portrait";
import LightBoxes from "../../../../components/LightBoxes/LightBoxes";
import styles from "../../BanThuKy.module.scss";
import type { CombatScore } from "./useCombatScore";

type Side = "do" | "xanh";

type Props = {
  side: Side;
  live: LiveMatchState;
  name: string | null;
  team: string;
  presses: (number | undefined)[];
  score: CombatScore;
  coTheGoiYTe: boolean;
  goiYTe: (side: Side) => void;
};

export default function CombatCorner({
  side,
  live,
  name,
  team,
  presses,
  score,
  coTheGoiYTe,
  goiYTe,
}: Props) {
  const red = side === "do";
  const daKetThuc = live.trangThai === "da_ket_thuc";
  const lights = !daKetThuc && <LightBoxes side={side} presses={presses} />;
  const anh = red ? live.anhDo : live.anhXanh;
  const gioiTinh = red ? live.gioiTinhDo : live.gioiTinhXanh;
  const diemChinhThuc = red ? live.diemChinhThucDo : live.diemChinhThucXanh;
  const nhacNho = red ? live.nhacNhoDo : live.nhacNhoXanh;
  const soCanhCaoHiep = red ? live.soCanhCaoHiepDo : live.soCanhCaoHiepXanh;
  const soCanhCao = red ? live.soCanhCaoDo : live.soCanhCaoXanh;
  const soLanYTeHiep = red ? live.soLanYTeHiepDo : live.soLanYTeHiepXanh;
  const soLanYTe = red ? live.soLanYTeDo : live.soLanYTeXanh;

  return (
    <div
      className={[
        red ? styles.cornerDo : styles.cornerXanh,
        daKetThuc
          ? live.nguoiThang === side
            ? styles.cornerWinner
            : styles.cornerLoser
          : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {red && lights}
      <div className={styles.cornerMain}>
        <span className={red ? styles.cornerLabelDo : styles.cornerLabelXanh}>
          {red ? "ĐỎ" : "XANH"}
        </span>
        <AthleteAvatar
          name={name ?? "—"}
          photoUrl={anh}
          fallbackUrl={defaultPortrait(
            gioiTinh,
            `/api/portraits/matches/${live.matchId}/${side}`,
          )}
          size={72}
        />
        <div className={styles.athNameBig}>{name}</div>
        <div className={styles.athUnit}>{team}</div>
        <div className={red ? styles.scoreNumDoBig : styles.scoreNumXanhBig}>
          {diemChinhThuc}
        </div>
        {daKetThuc ? (
          live.nguoiThang === side && (
            <div className={styles.winnerBadge}>
              <Award size={16} /> Thắng
            </div>
          )
        ) : (
          <>
            <div className={styles.stepBtnsBig}>
              <button onClick={() => score.adjustScore(side, -1)}>-1</button>
              <button onClick={() => score.adjustScore(side, 1)}>+1</button>
              <button onClick={() => score.adjustScore(side, -2)}>-2</button>
              <button onClick={() => score.adjustScore(side, 2)}>+2</button>
              <button onClick={() => score.adjustScore(side, 3)}>+3</button>
              <button
                className={styles.undoBtnBig}
                onClick={() => score.hoanTac(side)}
                disabled={!score.canUndo[side]}
                title={`Hoàn tác thao tác cộng/trừ điểm gần nhất bên ${red ? "Đỏ" : "Xanh"}`}
              >
                <Undo2 size={18} />
              </button>
            </div>
            <div className={styles.statusPanel}>
              <div className={styles.statusRow}>
                <div className={styles.statusLeft}>
                  <span className={styles.statusLabel}>Nhắc nhở</span>
                  <div
                    className={styles.miniDots}
                    title="Đủ 3 lần → tự trừ 2 điểm, reset về 0"
                  >
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className={i < nhacNho ? styles.miniDotOn : styles.miniDotOff}
                      />
                    ))}
                  </div>
                </div>
                <div className={styles.stepBtnsMini}>
                  <button
                    onClick={() => score.adjustNhacNho(side, -1)}
                    disabled={nhacNho === 0 && soCanhCaoHiep === 0}
                    title={
                      nhacNho > 0
                        ? "Bỏ 1 nhắc nhở"
                        : "Hoàn tác cảnh cáo vừa ghi: cộng lại 2 điểm, về 2 nhắc nhở"
                    }>
                    <Minus size={12} />
                  </button>
                  <button onClick={() => score.adjustNhacNho(side, 1)}>
                    <Plus size={12} />
                  </button>
                </div>
              </div>
              <div className={`${styles.statusRow} ${styles.rowCanhCao}`}>
                <div className={styles.statusLeft}>
                  <AlertTriangle size={13} />
                  <span className={styles.statusLabel}>Cảnh cáo</span>
                  <div
                    className={styles.miniDots}
                    title="Đủ 3 trong 1 hiệp, hoặc đủ 4 cả trận → xử thua ngay"
                  >
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className={i < soCanhCaoHiep ? styles.miniDotOn : styles.miniDotOff}
                      />
                    ))}
                  </div>
                </div>
                <span className={styles.matchCount}>{soCanhCao} / 4 cả trận</span>
              </div>
              <div className={`${styles.statusRow} ${styles.rowYTe}`}>
                <div className={styles.yTeTop}>
                  <div className={styles.statusLeft}>
                    <Siren size={13} />
                    <span className={styles.statusLabel}>Y tế</span>
                    <div
                      className={styles.miniDots}
                      title="Đủ 3 trong 1 hiệp, hoặc đủ 5 cả trận → xử thua ngay"
                    >
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className={i < soLanYTeHiep ? styles.miniDotOn : styles.miniDotOff}
                        />
                      ))}
                    </div>
                  </div>
                  <span className={styles.matchCount}>{soLanYTe} / 5 cả trận</span>
                </div>
                <button
                  className={styles.yTeCallBtnFull}
                  disabled={!coTheGoiYTe}
                  onClick={() => goiYTe(side)}
                >
                  <Siren size={15} /> Gọi y tế
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      {!red && lights}
    </div>
  );
}

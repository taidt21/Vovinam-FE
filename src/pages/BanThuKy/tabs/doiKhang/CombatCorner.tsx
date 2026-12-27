/** @format */

import type { ReactNode } from "react";
import { Minus, Plus, Undo2, Award, Siren, AlertTriangle, Megaphone } from "lucide-react";
import type { LiveMatchState } from "../../../../types";
import AthleteAvatar from "../../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../../lib/utils/portrait";
import styles from "./DieuHanhDoiKhang.module.scss";
import type { CombatScore } from "./useCombatScore";
import JudgeLights from "./JudgeLights";

type Side = "do" | "xanh";

type Props = {
  side: Side;
  live: LiveMatchState;
  name: string | null;
  team: string;
  // Bỏ trống ở màn xem lại trận: chỉ hiện, không có nút.
  controls?: {
    presses: (number | undefined)[];
    judges: (string | undefined)[];
    score: CombatScore;
    coTheGoiYTe: boolean;
    goiYTe: (side: Side) => void;
  };
};

const NUT_DIEM = [1, 2, 3, -1, -2];

export default function CombatCorner({ side, live, name, team, controls }: Props) {
  const red = side === "do";
  const daKetThuc = live.trangThai === "da_ket_thuc";
  const thang = daKetThuc && live.nguoiThang === side;
  const thua = daKetThuc && !!live.nguoiThang && !thang;
  const diemChinhThuc = red ? live.diemChinhThucDo : live.diemChinhThucXanh;
  const nhacNho = red ? live.nhacNhoDo : live.nhacNhoXanh;
  const soCanhCaoHiep = red ? live.soCanhCaoHiepDo : live.soCanhCaoHiepXanh;
  const soCanhCao = red ? live.soCanhCaoDo : live.soCanhCaoXanh;
  const soLanYTeHiep = red ? live.soLanYTeHiepDo : live.soLanYTeHiepXanh;
  const soLanYTe = red ? live.soLanYTeDo : live.soLanYTeXanh;
  const tenGoc = red ? "Đỏ" : "Xanh";

  const dong = (
    icon: ReactNode,
    label: string,
    soLan: number,
    title: string,
    caTran?: string,
    action?: ReactNode,
    className = "",
  ) => (
    <div className={`${styles.statusRow} ${className}`} title={title}>
      {icon}
      <span className={styles.statusLabel}>{label}</span>
      <span className={styles.miniDots} role="img" aria-label={`${soLan} trên 3`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < soLan ? styles.miniDotOn : styles.miniDotOff} />
        ))}
      </span>
      {caTran && (
        <span className={styles.matchCount}>
          {caTran}
          <span className={styles.matchCountPhu}> cả trận</span>
        </span>
      )}
      {action}
    </div>
  );

  return (
    <section
      aria-label={`Góc ${tenGoc}`}
      className={[
        styles.corner,
        red ? styles.cornerDo : styles.cornerXanh,
        thang ? styles.cornerWinner : thua ? styles.cornerLoser : "",
      ]
        .filter(Boolean)
        .join(" ")}>
      <div className={styles.cornerHead}>
        <AthleteAvatar
          name={name ?? "—"}
          photoUrl={red ? live.anhDo : live.anhXanh}
          fallbackUrl={defaultPortrait(
            red ? live.gioiTinhDo : live.gioiTinhXanh,
            `/api/portraits/matches/${live.matchId}/${side}`,
          )}
          size={72}
        />
        <div className={styles.cornerIdentity}>
          <span className={styles.cornerLabel}>{red ? "ĐỎ" : "XANH"}</span>
          <div className={styles.athName}>{name}</div>
          <div className={styles.athUnit}>{team}</div>
        </div>
        <div className={styles.scoreNum}>{diemChinhThuc}</div>
      </div>

      {daKetThuc || !controls ? (
        // Bên thua vẫn giữ chỗ để hai góc thẳng hàng.
        <div className={thang ? styles.winnerBadge : styles.winnerBadgeEmpty}>
          {thang && (
            <>
              <Award size={18} /> Thắng
            </>
          )}
        </div>
      ) : (
        <div className={styles.stepBtnsBig}>
          {NUT_DIEM.map((delta) => (
            <button
              key={delta}
              className={delta < 0 ? styles.stepMinus : undefined}
              aria-label={`${delta > 0 ? "Cộng" : "Trừ"} ${Math.abs(delta)} điểm ${tenGoc}`}
              onClick={() => controls.score.adjustScore(side, delta)}>
              {delta > 0 ? `+${delta}` : `−${-delta}`}
            </button>
          ))}
          <button
            className={styles.undoBtnBig}
            onClick={() => controls.score.hoanTac(side)}
            disabled={!controls.score.canUndo[side]}
            aria-label={`Hoàn tác điểm ${tenGoc}`}
            title={`Hoàn tác lần cộng/trừ điểm gần nhất bên ${tenGoc}`}>
            <Undo2 size={18} />
          </button>
        </div>
      )}

      {controls && !daKetThuc && <JudgeLights presses={controls.presses} judges={controls.judges} />}

      <div className={styles.statusPanel}>
        {dong(
          <Megaphone size={15} />,
          "Nhắc nhở",
          nhacNho,
          "Đủ 3 nhắc nhở: trừ 2 điểm, thêm 1 cảnh cáo",
          undefined,
          controls && !daKetThuc && (
            <span className={styles.stepBtnsMini}>
              <button
                onClick={() => controls.score.adjustNhacNho(side, -1)}
                disabled={nhacNho === 0 && soCanhCaoHiep === 0}
                aria-label={`Bớt nhắc nhở ${tenGoc}`}
                title={
                  nhacNho > 0
                    ? "Bỏ 1 nhắc nhở"
                    : "Hoàn tác cảnh cáo vừa ghi: cộng lại 2 điểm, về 2 nhắc nhở"
                }>
                <Minus size={16} />
              </button>
              <button
                onClick={() => controls.score.adjustNhacNho(side, 1)}
                aria-label={`Thêm nhắc nhở ${tenGoc}`}
                title="Thêm 1 nhắc nhở">
                <Plus size={16} />
              </button>
            </span>
          ),
        )}
        {dong(
          <AlertTriangle size={15} />,
          "Cảnh cáo",
          soCanhCaoHiep,
          "Đủ 3 trong một hiệp hoặc 4 cả trận: xử thua",
          `${soCanhCao}/4`,
          undefined,
          styles.rowCanhCao,
        )}
        {dong(
          <Siren size={15} />,
          "Y tế",
          soLanYTeHiep,
          "Đủ 3 trong một hiệp hoặc 5 cả trận: xử thua",
          `${soLanYTe}/5`,
          controls && !daKetThuc && (
            <button
              className={styles.yTeCallBtn}
              disabled={!controls.coTheGoiYTe}
              onClick={() => controls.goiYTe(side)}>
              Gọi y tế
            </button>
          ),
          styles.rowYTe,
        )}
      </div>
    </section>
  );
}

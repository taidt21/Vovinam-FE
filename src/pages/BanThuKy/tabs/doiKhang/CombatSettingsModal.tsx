/** @format */

import type { LiveMatchState } from "../../../../types";
import { updateCourtSettings } from "../../../../lib/api/courtSettingsApi";
import Modal from "../../../../components/Modal/Modal";
import styles from "../../BanThuKy.module.scss";
import type { CombatScore } from "./useCombatScore";

type Props = {
  live: LiveMatchState;
  courtId: string;
  patch: CombatScore["patch"];
  onClose: () => void;
};

export default function CombatSettingsModal({
  live,
  courtId,
  patch,
  onClose,
}: Props) {
  return (
    <Modal title="Cài đặt trận đấu" onClose={onClose}>
      <div className={styles.settingsForm}>
        <p className={styles.hint}>
          Áp dụng cho trận này và TỰ ĐỘNG dùng lại cho các trận sau của đúng sân
          này — không cần chỉnh lại mỗi trận.
        </p>
        <label className={styles.field}>
          <span>Số hiệp</span>
          <input
            type="number"
            min={1}
            max={5}
            value={live.tongSoHiep}
            onChange={(e) => {
              const tongSoHiep = Number(e.target.value);
              patch({ tongSoHiep });
              updateCourtSettings(courtId, {
                tongSoHiep,
                thoiGianHiepGiay: live.thoiGianHiepGiay,
                thoiGianNghiGiay: live.thoiGianNghiGiay,
              }).catch(() => {});
            }}
          />
        </label>
        <label className={styles.field}>
          <span>Thời gian mỗi hiệp (giây)</span>
          <input
            type="number"
            min={30}
            step={10}
            value={live.thoiGianHiepGiay}
            onChange={(e) => {
              const thoiGianHiepGiay = Number(e.target.value);
              patch({
                thoiGianHiepGiay,
                thoiGianConLaiGiay: thoiGianHiepGiay,
              });
              updateCourtSettings(courtId, {
                tongSoHiep: live.tongSoHiep,
                thoiGianHiepGiay,
                thoiGianNghiGiay: live.thoiGianNghiGiay,
              }).catch(() => {});
            }}
          />
        </label>
        <label className={styles.field}>
          <span>Thời gian nghỉ giữa hiệp (giây)</span>
          <input
            type="number"
            min={10}
            step={10}
            value={live.thoiGianNghiGiay}
            onChange={(e) => {
              const thoiGianNghiGiay = Number(e.target.value);
              patch({ thoiGianNghiGiay });
              updateCourtSettings(courtId, {
                tongSoHiep: live.tongSoHiep,
                thoiGianHiepGiay: live.thoiGianHiepGiay,
                thoiGianNghiGiay,
              }).catch(() => {});
            }}
          />
        </label>
      </div>
    </Modal>
  );
}

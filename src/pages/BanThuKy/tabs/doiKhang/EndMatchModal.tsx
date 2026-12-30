/** @format */

import { useState } from "react";
import type { LiveMatchState, LyDoKetThuc } from "../../../../types";
import Modal from "../../../../components/Modal/Modal";
import { LY_DO_OPTIONS } from "../../helpers";
import styles from "./DieuHanhDoiKhang.module.scss";

export default function EndMatchModal({
  live,
  tenDo,
  tenXanh,
  onPick,
  onClose,
}: {
  live: LiveMatchState;
  tenDo: string;
  tenXanh: string;
  onPick: (thang: "do" | "xanh" | null, lyDo: LyDoKetThuc) => void;
  onClose: () => void;
}) {
  const [lyDo, setLyDo] = useState<LyDoKetThuc>("thang_diem");
  return (
    <Modal title="Kết thúc trận" onClose={onClose}>
      <div className={styles.settingsForm}>
        {live.trangThai === "dang_thi" && (
          <p className={styles.alert}>
            Đồng hồ vẫn đang chạy cho đến khi bạn chọn người thắng.
          </p>
        )}
        <label className={styles.field}>
          <span>1. Lý do kết thúc</span>
          <select value={lyDo} onChange={(e) => setLyDo(e.target.value as LyDoKetThuc)}>
            {LY_DO_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.field}>
          <span>2. Bấm vào người thắng</span>
          <div className={styles.pickRow}>
            <button className={styles.pickDoBig} onClick={() => onPick("do", lyDo)}>
              <small>Đỏ thắng</small>
              <strong>{tenDo}</strong>
              <span>{live.diemChinhThucDo}</span>
            </button>
            <button className={styles.pickXanhBig} onClick={() => onPick("xanh", lyDo)}>
              <small>Xanh thắng</small>
              <strong>{tenXanh}</strong>
              <span>{live.diemChinhThucXanh}</span>
            </button>
            <button className={styles.pickNone} onClick={() => onPick(null, "hai_ben_bi_loai")}>
              <strong>Cả hai bị loại hoặc bỏ cuộc</strong>
              <small>Không ai thắng, không ai vào vòng sau</small>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

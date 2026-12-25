/** @format */

import { useState, type FormEvent } from "react";
import type { LiveMatchState } from "../../../../types";
import {
  COURT_LIMITS,
  updateCourtSettings,
} from "../../../../lib/api/courtSettingsApi";
import Modal from "../../../../components/Modal/Modal";
import styles from "../../BanThuKy.module.scss";
import type { CombatScore } from "./useCombatScore";

type Props = {
  live: LiveMatchState;
  courtId: string;
  patch: CombatScore["patch"];
  onClose: () => void;
};

const FIELDS = [
  ["tongSoHiep", "Số hiệp", ""],
  ["thoiGianHiepGiay", "Thời gian mỗi hiệp", " giây"],
  ["thoiGianNghiGiay", "Thời gian nghỉ giữa hiệp", " giây"],
] as const;

export default function CombatSettingsModal({
  live,
  courtId,
  patch,
  onClose,
}: Props) {
  // Giữ dạng chữ để xóa trắng rồi gõ lại được. Chỉ gửi khi bấm Lưu.
  const [form, setForm] = useState({
    tongSoHiep: String(live.tongSoHiep),
    thoiGianHiepGiay: String(live.thoiGianHiepGiay),
    thoiGianNghiGiay: String(live.thoiGianNghiGiay),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const settings = {
      tongSoHiep: Number(form.tongSoHiep),
      thoiGianHiepGiay: Number(form.thoiGianHiepGiay),
      thoiGianNghiGiay: Number(form.thoiGianNghiGiay),
    };
    setSaving(true);
    setError("");
    try {
      await updateCourtSettings(courtId, settings);
      patch(settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa lưu được cài đặt.");
      setSaving(false);
    }
  };

  return (
    <Modal title="Cài đặt trận đấu" onClose={onClose}>
      <form className={styles.settingsForm} onSubmit={save}>
        <p className={styles.hint}>
          Áp dụng cho trận này và TỰ ĐỘNG dùng lại cho các trận sau của đúng sân
          này — không cần chỉnh lại mỗi trận.
        </p>
        {FIELDS.map(([key, label, unit]) => (
          <label key={key} className={styles.field}>
            <span>
              {label} ({COURT_LIMITS[key].min}–{COURT_LIMITS[key].max}
              {unit})
            </span>
            <input
              type="number"
              required
              {...COURT_LIMITS[key]}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
            />
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className={styles.btnPrimary} disabled={saving}>
          {saving ? "Đang lưu…" : "Lưu cài đặt"}
        </button>
      </form>
    </Modal>
  );
}

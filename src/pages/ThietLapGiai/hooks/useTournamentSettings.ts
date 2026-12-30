import { useEffect, useState, type FormEvent } from "react";
import type { Tournament } from "../../../types";
import { apiGet, apiPut } from "../../../lib/api/api";

const formOf = ({ id: _id, ...fields }: Tournament) => fields;

export function useTournamentSettings(setLoadError: (message: string) => void) {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [form, setForm] = useState({
    ten: "",
    soSan: 1,
    choPhepHiepPhu: false,
    heSoVang: 50,
    heSoBac: 20,
    heSoDong: 10,
    choPhepDongHangBaQuyen: true,
    cuaSoDongThuanGiay: 1.5,
    tieuDeThe: "",
  });
  const [savingTournament, setSavingTournament] = useState(false);
  useEffect(() => {
    apiGet<Tournament>("/tournament")
      .then((t) => {
        setTournament(t);
        setForm(formOf(t));
      })
      .catch(() =>
        setLoadError("Không tải được thông tin giải — kiểm tra backend đã chạy chưa"),
      );
  }, [setLoadError]);
  const changedKeys = tournament
    ? (Object.keys(form) as (keyof typeof form)[]).filter((key) => form[key] !== tournament[key])
    : [];
  const handleSubmitTournament = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTournament(true);
    try {
      // Chỉ gửi mục đã sửa, để không đưa mục người khác vừa đổi ở máy khác về giá trị cũ.
      const updated = await apiPut<Tournament>(
        "/tournament",
        Object.fromEntries(changedKeys.map((key) => [key, form[key]])),
      );
      setTournament(updated);
      setForm(formOf(updated));
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Lưu thông tin giải thất bại.");
    } finally {
      setSavingTournament(false);
    }
  };
  const dirty = changedKeys.length > 0;
  return { tournament, form, setForm, savingTournament, dirty, handleSubmitTournament };
}

export type TournamentSettings = ReturnType<typeof useTournamentSettings>;

import { useEffect, useState, type FormEvent } from "react";
import type { Tournament } from "../../../types";
import { apiGet, apiPut } from "../../../lib/api/api";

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
        setForm({
          ten: t.ten,
          soSan: t.soSan,
          choPhepHiepPhu: t.choPhepHiepPhu,
          heSoVang: t.heSoVang,
          heSoBac: t.heSoBac,
          heSoDong: t.heSoDong,
          choPhepDongHangBaQuyen: t.choPhepDongHangBaQuyen,
          cuaSoDongThuanGiay: t.cuaSoDongThuanGiay,
          tieuDeThe: t.tieuDeThe,
        });
      })
      .catch(() =>
        setLoadError("Không tải được thông tin giải — kiểm tra backend đã chạy chưa"),
      );
  }, [setLoadError]);
  const handleSubmitTournament = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTournament(true);
    try {
      const updated = await apiPut<Tournament>("/tournament", form);
      setTournament(updated);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Lưu thông tin giải thất bại.");
    } finally {
      setSavingTournament(false);
    }
  };
  const dirty =
    tournament !== null &&
    (Object.keys(form) as (keyof typeof form)[]).some((key) => form[key] !== tournament[key]);
  return { tournament, form, setForm, savingTournament, dirty, handleSubmitTournament };
}

export type TournamentSettings = ReturnType<typeof useTournamentSettings>;

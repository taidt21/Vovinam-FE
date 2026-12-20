import { useState, type FormEvent } from "react";
import { apiPost, apiPut, apiDelete } from "../../../lib/api/api";
import { NHOM_TUOI_OPTIONS } from "../../../lib/utils/nhomTuoi";
import type { Athlete, AthleteFormState } from "../types";
import { uploadPhoto } from "../photos";

export const CURRENT_YEAR = new Date().getFullYear();

const EMPTY_ATHLETE_FORM: AthleteFormState = {
  hoTen: "",
  namSinh: CURRENT_YEAR - 15,
  gioiTinh: "nam",
  nhomTuoi: NHOM_TUOI_OPTIONS[0],
  teamId: "",
  eventIds: [],
  anhDaiDien: null,
};

export function useAthleteEditor(reloadTeamsAndAthletes: () => Promise<void>) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddAthlete, setShowAddAthlete] = useState(false);
  const [submittingAthlete, setSubmittingAthlete] = useState(false);
  const [athleteForm, setAthleteForm] = useState<AthleteFormState>(EMPTY_ATHLETE_FORM);

  const [formPhoto, setFormPhoto] = useState<File | null>(null);
  const openAddAthlete = () => {
    setFormPhoto(null);
    setEditingId(null);
    setAthleteForm(EMPTY_ATHLETE_FORM);
    setShowAddAthlete(true);
  };

  const openEditAthlete = (athlete: Athlete) => {
    setFormPhoto(null);
    setEditingId(athlete.id);
    setAthleteForm({
      hoTen: athlete.hoTen,
      namSinh: athlete.namSinh,
      gioiTinh: athlete.gioiTinh,
      nhomTuoi: athlete.nhomTuoi,
      teamId: athlete.teamId,
      eventIds: athlete.eventIds,
      anhDaiDien: athlete.anhDaiDien ?? null,
    });
    setShowAddAthlete(true);
  };

  const toggleEventIdInForm = (eventId: string) => {
    setAthleteForm((prev) => ({
      ...prev,
      eventIds: prev.eventIds.includes(eventId)
        ? prev.eventIds.filter((id) => id !== eventId)
        : [...prev.eventIds, eventId],
    }));
  };

  const submitAthlete = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingAthlete(true);
    try {
      let id = editingId;
      if (id) await apiPut(`/dashboard/athletes/${id}`, athleteForm);
      else id = (await apiPost<Athlete>("/dashboard/athletes", athleteForm)).id;
      if (formPhoto) {
        try {
          await uploadPhoto("athletes", id, formPhoto);
        } catch (err) {
          window.alert(
            "Đã lưu hồ sơ. Chưa lưu được ảnh. " + (err instanceof Error ? err.message : ""),
          );
        }
      }
      setShowAddAthlete(false);
      await reloadTeamsAndAthletes().catch(() =>
        window.alert("Đã lưu hồ sơ. Hãy tải lại trang để cập nhật danh sách."),
      );
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : "Lưu VĐV thất bại — kiểm tra backend đã chạy chưa",
      );
    } finally {
      setSubmittingAthlete(false);
    }
  };

  const deleteAthlete = async (a: Athlete) => {
    if (!window.confirm(`Xóa VĐV "${a.hoTen}"? Không thể hoàn tác.`)) return;
    try {
      await apiDelete(`/dashboard/athletes/${a.id}`);
      await reloadTeamsAndAthletes();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Xóa VĐV thất bại");
    }
  };
  return {
    showAddAthlete,
    setShowAddAthlete,
    editingId,
    submittingAthlete,
    athleteForm,
    setAthleteForm,
    formPhoto,
    setFormPhoto,
    openAddAthlete,
    openEditAthlete,
    toggleEventIdInForm,
    submitAthlete,
    deleteAthlete,
  };
}

export type AthleteEditor = ReturnType<typeof useAthleteEditor>;

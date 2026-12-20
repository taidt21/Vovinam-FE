import { useState, type FormEvent } from "react";
import { apiPost, apiPut, apiDelete } from "../../../lib/api/api";
import type { Team } from "../types";
import { uploadPhoto } from "../photos";
import type { Directory } from "./useDirectory";

export function useTeamEditor(
  reloadTeamsAndAthletes: () => Promise<void>,
  { filterTeamId, setFilterTeamId }: Pick<Directory, "filterTeamId" | "setFilterTeamId">,
) {
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamNameInput, setTeamNameInput] = useState("");
  const [submittingTeam, setSubmittingTeam] = useState(false);
  const [formPhoto, setFormPhoto] = useState<File | null>(null);
  const openAddTeam = () => {
    setFormPhoto(null);
    setEditingTeamId(null);
    setTeamNameInput("");
    setShowAddTeam(true);
  };

  const openEditTeam = (team: Team) => {
    setFormPhoto(null);
    setEditingTeamId(team.id);
    setTeamNameInput(team.ten);
    setShowAddTeam(true);
  };

  const submitTeam = async (e: FormEvent) => {
    e.preventDefault();
    const ten = teamNameInput.trim();
    if (!ten) return;
    setSubmittingTeam(true);
    try {
      let id = editingTeamId;
      if (id) await apiPut(`/dashboard/teams/${id}`, { ten });
      else id = (await apiPost<Team>("/dashboard/teams", { ten })).id;
      if (formPhoto) {
        try {
          await uploadPhoto("teams", id, formPhoto);
        } catch (err) {
          window.alert(
            "Đã lưu hồ sơ. Chưa lưu được ảnh. " + (err instanceof Error ? err.message : ""),
          );
        }
      }
      setShowAddTeam(false);
      await reloadTeamsAndAthletes().catch(() =>
        window.alert("Đã lưu hồ sơ. Hãy tải lại trang để cập nhật danh sách."),
      );
      setTeamNameInput("");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Lưu đoàn thất bại");
    } finally {
      setSubmittingTeam(false);
    }
  };

  const deleteTeam = async (t: Team) => {
    if (t.soVdv > 0) {
      window.alert(
        `Không thể xóa "${t.ten}" — còn ${t.soVdv} VĐV thuộc đoàn này. Xóa hoặc chuyển đoàn cho các VĐV đó trước.`,
      );
      return;
    }
    if (!window.confirm(`Xóa đoàn "${t.ten}"? Không thể hoàn tác.`)) return;
    try {
      await apiDelete(`/dashboard/teams/${t.id}`);
      await reloadTeamsAndAthletes();
      if (filterTeamId === t.id) setFilterTeamId("all");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Xóa đoàn thất bại");
    }
  };
  return {
    showAddTeam,
    setShowAddTeam,
    editingTeamId,
    teamNameInput,
    setTeamNameInput,
    submittingTeam,
    openAddTeam,
    openEditTeam,
    submitTeam,
    deleteTeam,
    setFormPhoto,
  };
}

export type TeamEditor = ReturnType<typeof useTeamEditor>;

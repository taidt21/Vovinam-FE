import { useRef, useState, type ReactNode } from "react";
import type { PhotoFolder } from "../types";
import { uploadPhoto } from "../photos";
import type { RegistrationData } from "./useRegistrationData";

export function usePhotoPicker(
  coQuyenSua: boolean,
  toggleTeamFilter: (teamId: string) => void,
  { setTeams, setAthletes }: Pick<RegistrationData, "setTeams" | "setAthletes">,
) {
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const target = useRef<{ folder: PhotoFolder; id: string } | null>(null);

  const photoButton = (folder: PhotoFolder, id: string, name: string, avatar: ReactNode) => {
    if (!coQuyenSua && folder === "athletes") return avatar;
    const label = !coQuyenSua
      ? `Lọc VĐV đoàn ${name}`
      : folder === "teams"
        ? `Đổi logo đoàn ${name}`
        : `Đổi ảnh VĐV ${name}`;
    return (
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={uploading}
        style={{
          display: "inline-flex",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: "pointer",
        }}
        onClick={() => {
          if (!coQuyenSua) {
            toggleTeamFilter(id);
            return;
          }
          target.current = { folder, id };
          picker.current?.click();
        }}
      >
        {avatar}
      </button>
    );
  };

  const changePhoto = async (file?: File) => {
    const selected = target.current;
    if (!selected || !file) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert("Ảnh vượt quá 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const path = await uploadPhoto(selected.folder, selected.id, file);
      if (selected.folder === "teams")
        setTeams((rows) =>
          rows.map((row) => (row.id === selected.id ? { ...row, logoUrl: path } : row)),
        );
      else
        setAthletes((rows) =>
          rows.map((row) => (row.id === selected.id ? { ...row, anhDaiDien: path } : row)),
        );
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Chưa lưu được ảnh.");
    } finally {
      setUploading(false);
    }
  };
  return { uploading, picker, photoButton, changePhoto };
}

export type PhotoPicker = ReturnType<typeof usePhotoPicker>;

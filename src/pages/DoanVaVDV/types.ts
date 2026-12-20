import type { GioiTinh } from "../../types";

export interface Team {
  id: string;
  ten: string;
  soVdv: number;
  logoUrl?: string | null;
}

export interface Athlete {
  id: string;
  hoTen: string;
  namSinh: number;
  gioiTinh: GioiTinh;
  nhomTuoi: number;
  teamId: string;
  eventIds: string[];
  anhDaiDien: string | null;
}

export type AthleteFormState = Omit<Athlete, "id">;

export type PhotoFolder = "teams" | "athletes";

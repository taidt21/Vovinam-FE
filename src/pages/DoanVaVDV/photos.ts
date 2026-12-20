import { apiUpload } from "../../lib/api/api";
import type { PhotoFolder } from "./types";

export const acceptPhoto = "image/jpeg,image/png,image/webp";

export async function uploadPhoto(folder: PhotoFolder, id: string, file: File) {
  const data = new FormData();
  data.append("file", file);
  const response = await apiUpload<{ path: string }>(
    `/dashboard/${folder}/${id}/photo`,
    data,
  );
  return response.path;
}

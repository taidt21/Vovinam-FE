import { apiUpload } from "./api";

export type ImportStatus = "moi" | "cap_nhat" | "da_co" | "loi";

export interface EventImportRow {
  dong: number;
  ten: string;
  nhomTuoi: string;
  soNguoi: string;
  thoiGian: string;
  trangThai: ImportStatus;
  ghiChu: string;
}

export interface AthleteImportRow {
  dong: number;
  donVi: string;
  hoTen: string;
  namSinh: string;
  gioiTinh: string;
  nhomTuoi: string;
  noiDung: string[];
  coAnh: boolean;
  trangThai: ImportStatus;
  ghiChu: string;
}

export interface RegistrationImportResult {
  xemTruoc: boolean; // chưa ghi gì
  noiDungMoi: number;
  noiDungCapNhat: number;
  donVi: number;
  donViMoi: number;
  logoDonVi: number;
  canBo: number;
  canBoCapNhat: number;
  anhCanBo: number;
  vdv: number;
  vdvCapNhat: number;
  anhVdv: number;
  dangKyNoiDung: number;
  coTheCapNhat: number; // khác với phần mềm nhưng chưa sửa vì không chọn cập nhật
  dongNoiDung: EventImportRow[];
  dongVdv: AthleteImportRow[];
  noiDungNgoaiTep: string[];
  donViNgoaiTep: string[];
  vdvNgoaiTep: string[];
  doiHinh: string[];
  donViTrung: string[];
  canhBao: string[];
  canhBaoAnh: string[];
}

export interface ImportOptions {
  preview: boolean;
  updateExisting: boolean;
}

function send(path: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiUpload<RegistrationImportResult>(path, form);
}

export const importRegistrationExcel = (file: File, { preview, updateExisting }: ImportOptions) =>
  send(`/import/registration?preview=${preview}&updateExisting=${updateExisting}`, file);

export const importEventsExcel = (file: File, { preview }: ImportOptions) =>
  send(`/import/events?preview=${preview}`, file);

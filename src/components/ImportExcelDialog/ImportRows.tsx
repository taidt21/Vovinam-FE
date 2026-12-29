import { useState } from "react";
import type { ImportStatus, RegistrationImportResult } from "../../lib/api/registrationImportApi";
import styles from "./ImportExcelDialog.module.scss";

const TRANG_THAI: Record<ImportStatus, { label: string; thuTu: number }> = {
  loi: { label: "Lỗi", thuTu: 0 },
  cap_nhat: { label: "Cập nhật", thuTu: 1 },
  moi: { label: "Mới", thuTu: 2 },
  da_co: { label: "Đã có", thuTu: 3 },
};

type Dong = { dong: number; trangThai: ImportStatus; ghiChu: string };

// Dòng lỗi lên đầu. Cùng trạng thái thì dòng có ghi chú lên trước.
function xepDong<T extends Dong>(rows: T[]) {
  const thuTu = (r: T) => TRANG_THAI[r.trangThai].thuTu * 2 + (r.ghiChu ? 0 : 1);
  return [...rows].sort((a, b) => thuTu(a) - thuTu(b) || a.dong - b.dong);
}

function KetQua({ dong: { trangThai, ghiChu } }: { dong: Dong }) {
  return (
    <td className={styles.resultCell}>
      <span className={styles[trangThai]}>{TRANG_THAI[trangThai].label}</span>
      {ghiChu && <p>{ghiChu}</p>}
    </td>
  );
}

const loi = (r: Dong) => (r.trangThai === "loi" ? styles.rowError : undefined);

// Từng dòng trong file và việc máy chủ sẽ làm, hoặc đã làm, với dòng đó.
export default function ImportRows({ result }: { result: RegistrationImportResult }) {
  const { dongVdv, dongNoiDung } = result;
  const [tab, setTab] = useState<"vdv" | "noi_dung">("vdv");
  const xemVdv = dongVdv.length > 0 && tab === "vdv";
  if (dongVdv.length + dongNoiDung.length === 0) return null; // tệp chỉ có đơn vị và cán bộ đoàn

  return (
    <>
      {dongVdv.length > 0 && dongNoiDung.length > 0 && (
        <div className={styles.tabs}>
          <button type="button" aria-pressed={xemVdv} onClick={() => setTab("vdv")}>
            VĐV ({dongVdv.length})
          </button>
          <button type="button" aria-pressed={!xemVdv} onClick={() => setTab("noi_dung")}>
            Nội dung ({dongNoiDung.length})
          </button>
        </div>
      )}
      <div className={styles.tableWrap}>
        {xemVdv ? (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Dòng</th>
                <th>VĐV</th>
                <th>Đơn vị</th>
                <th>Nội dung</th>
                <th>Ảnh</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {xepDong(dongVdv).map((r) => (
                <tr key={r.dong} className={loi(r)}>
                  <td data-nhan="Dòng">{r.dong}</td>
                  <td>
                    <strong>{r.hoTen || "—"}</strong>
                    <small>
                      {[r.gioiTinh, r.namSinh, r.nhomTuoi && `Nhóm ${r.nhomTuoi}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </td>
                  <td>{r.donVi || "—"}</td>
                  <td data-nhan="Nội dung:">{r.noiDung.join(", ") || "—"}</td>
                  <td data-nhan="Ảnh:">{r.coAnh ? "Có" : "—"}</td>
                  <KetQua dong={r} />
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Dòng</th>
                <th>Nội dung</th>
                <th>Nhóm tuổi</th>
                <th>Số người</th>
                <th>Thời gian</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {xepDong(dongNoiDung).map((r) => (
                <tr key={r.dong} className={loi(r)}>
                  <td data-nhan="Dòng">{r.dong}</td>
                  <td>
                    <strong>{r.ten || "—"}</strong>
                  </td>
                  <td>{r.nhomTuoi || "—"}</td>
                  <td data-nhan="Số người:">{r.soNguoi || "—"}</td>
                  <td data-nhan="Thời gian:">{r.thoiGian || "—"}</td>
                  <KetQua dong={r} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

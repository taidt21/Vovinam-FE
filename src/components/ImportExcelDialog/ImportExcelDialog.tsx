import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Upload } from "lucide-react";
import Modal from "../Modal/Modal";
import ImportRows from "./ImportRows";
import type { ImportOptions, RegistrationImportResult } from "../../lib/api/registrationImportApi";
import styles from "./ImportExcelDialog.module.scss";

// Danh sách dài thì thu gọn, để bảng kết quả bên dưới không bị đẩy khuất.
function DanhSach({
  tieuDe,
  dong,
  moSan,
  cachSua,
}: {
  tieuDe: string;
  dong: string[];
  moSan?: boolean;
  cachSua?: string;
}) {
  if (dong.length === 0) return null;
  return (
    <details className={styles.notes} open={moSan || dong.length <= 3}>
      <summary>
        {tieuDe} ({dong.length}){cachSua && <small>{cachSua}</small>}
      </summary>
      <ul>
        {dong.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>
    </details>
  );
}

// Chọn file, xem trước đúng những gì máy chủ sẽ ghi, rồi mới nhập.
export default function ImportExcelDialog({
  title,
  huongDan,
  taiFileMau,
  hoiCapNhat = false,
  nhap,
  onImported,
  onClose,
}: {
  title: string;
  huongDan: string;
  taiFileMau: () => Promise<void>;
  hoiCapNhat?: boolean; // cho chọn có sửa dữ liệu đã có hay không
  nhap: (file: File, options: ImportOptions) => Promise<RegistrationImportResult>;
  onImported: (result: RegistrationImportResult) => Promise<void>;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [capNhat, setCapNhat] = useState(false);
  // capNhat trong result là lựa chọn đã dùng để ra bảng đang hiện.
  const [result, setResult] = useState<(RegistrationImportResult & { capNhat: boolean }) | null>(
    null,
  );
  const [dangLam, setDangLam] = useState("");
  const [loi, setLoi] = useState("");

  const chay = async (chon: File, options: ImportOptions) => {
    setDangLam(options.preview ? "Đang đọc file..." : "Đang nhập, xin chờ...");
    setLoi("");
    setCapNhat(options.updateExisting);
    try {
      const next = await nhap(chon, options);
      setFile(chon);
      setResult({ ...next, capNhat: options.updateExisting });
      if (!options.preview)
        await onImported(next).catch(() =>
          setLoi("Đã nhập xong nhưng chưa tải lại được danh sách. Hãy tải lại trang."),
        );
    } catch (error) {
      setCapNhat(capNhat); // bảng đang hiện vẫn theo lựa chọn cũ
      setLoi(error instanceof Error ? error.message : "Không đọc được file.");
    } finally {
      setDangLam("");
    }
  };

  const chonFile = async (chon?: File) => {
    if (!chon) return;
    try {
      // Giữ nguyên nội dung lúc chọn, để lưu lại file trong Excel không làm lần nhập khác lần xem.
      const banSao = new File([await chon.arrayBuffer()], chon.name);
      setResult(null);
      await chay(banSao, { preview: true, updateExisting: false });
    } catch {
      setLoi("Không mở được file. Hãy chọn lại.");
    }
  };

  const oChonFile = (
    <input
      ref={input}
      type="file"
      accept=".xlsx"
      hidden
      onChange={(e) => {
        const chon = e.currentTarget.files?.[0];
        e.currentTarget.value = "";
        void chonFile(chon);
      }}
    />
  );
  const thongBaoLoi = loi && (
    <p className={styles.error} role="alert">
      <AlertTriangle size={16} aria-hidden="true" /> {loi}
    </p>
  );
  const dong = () => {
    if (!dangLam) onClose();
  };

  if (!result)
    return (
      <Modal title={title} onClose={dong} size="lg">
        {oChonFile}
        {thongBaoLoi}
        <div className={styles.upload}>
          <button
            type="button"
            className={styles.dropZone}
            disabled={!!dangLam}
            onClick={() => input.current?.click()}
          >
            <Upload size={28} aria-hidden="true" />
            <strong>{dangLam || "Chọn file Excel (.xlsx)"}</strong>
            <span>{huongDan}</span>
          </button>
          <button type="button" className={styles.templateLink} onClick={() => void taiFileMau()}>
            <Download size={14} aria-hidden="true" /> Tải file mẫu
          </button>
        </div>
      </Modal>
    );

  const daNhap = !result.xemTruoc;
  const cacDong = [...result.dongVdv, ...result.dongNoiDung];
  const soLoi = cacDong.filter((r) => r.trangThai === "loi").length + result.canhBao.length;
  const soCapNhat = result.noiDungCapNhat + result.canBoCapNhat + result.vdvCapNhat;
  const soThem = result.noiDungMoi + result.donViMoi + result.canBo + result.vdv;
  const coViec = soThem + soCapNhat + result.logoDonVi > 0;
  const soAnh = result.logoDonVi + result.anhCanBo + result.anhVdv;
  const chiNoiDung = result.donVi === 0 && result.dongVdv.length === 0;
  const soLieu = [
    { ten: "Nội dung mới", so: result.noiDungMoi },
    !chiNoiDung && { ten: "Đơn vị mới", so: result.donViMoi },
    !chiNoiDung && { ten: "Cán bộ mới", so: result.canBo },
    !chiNoiDung && { ten: "VĐV mới", so: result.vdv },
    { ten: "Cập nhật", so: soCapNhat },
    soAnh > 0 && { ten: daNhap ? "Ảnh đã tải" : "Ảnh sẽ tải", so: soAnh },
    { ten: "Dòng lỗi", so: soLoi, xau: soLoi > 0 },
  ].filter((x) => x !== false);

  return (
    <Modal title={title} onClose={dong} size="xl">
      {oChonFile}
      <div className={styles.review}>
        {thongBaoLoi}
        <p className={daNhap ? styles.done : styles.fileName} role="status">
          {daNhap ? (
            <>
              <CheckCircle2 size={18} aria-hidden="true" /> Đã nhập xong {file?.name}
            </>
          ) : (
            <span>
              Xem trước <strong>{file?.name}</strong>. Chưa ghi gì vào phần mềm.
              {soAnh > 0 && " Khi nhập, máy cần có internet để tải ảnh."}
            </span>
          )}
        </p>

        <div className={styles.tiles}>
          {soLieu.map(({ ten, so, xau }) => (
            <div key={ten} className={xau ? styles.tileError : undefined}>
              <strong>{so}</strong>
              <span>{ten}</span>
            </div>
          ))}
        </div>

        {hoiCapNhat && !daNhap && (result.coTheCapNhat > 0 || result.capNhat) && (
          <label className={styles.checkOption}>
            <input
              type="checkbox"
              checked={capNhat}
              disabled={!!dangLam}
              onChange={(e) =>
                file && void chay(file, { preview: true, updateExisting: e.target.checked })
              }
            />
            <span>
              Sửa cả dữ liệu đã có theo file
              <small>
                {result.capNhat
                  ? "Giới tính, nhóm tuổi, nội dung, ảnh và logo sẽ sửa theo file. Ô trống thì giữ nguyên."
                  : `Có ${result.coTheCapNhat} dòng khác với phần mềm. Không chọn thì chỉ thêm mục mới và ảnh còn thiếu.`}
              </small>
            </span>
          </label>
        )}

        <DanhSach tieuDe="Cán bộ có lỗi, không nhập được" dong={result.canhBao} moSan />
        <DanhSach
          tieuDe="Đơn vị trùng tên nên được gộp làm một"
          cachSua="Nếu là hai đơn vị khác nhau, hãy đổi tên một bên trên web rồi tải lại file."
          dong={result.donViTrung}
        />
        <DanhSach
          tieuDe="Ảnh và logo chưa tải được"
          cachSua="Khi có internet, hãy nhập lại file này để lấy các ảnh còn thiếu."
          dong={result.canhBaoAnh}
        />
        <DanhSach tieuDe="Đội chưa đúng số người" dong={result.doiHinh} />
        <DanhSach
          tieuDe="VĐV có trong phần mềm nhưng không có trong file"
          cachSua="Nếu người đó đã rút hoặc đã đổi tên, năm sinh trên web, hãy xóa bản cũ trong danh sách VĐV."
          dong={result.vdvNgoaiTep}
        />
        <DanhSach
          tieuDe="Đơn vị có trong phần mềm nhưng không có trong file"
          dong={result.donViNgoaiTep}
        />
        <DanhSach
          tieuDe="Nội dung có trong phần mềm nhưng không có trong file"
          dong={result.noiDungNgoaiTep}
        />

        <ImportRows result={result} />

        <div className={styles.actions}>
          {soLoi > 0 && (
            <span>
              {daNhap
                ? "Các dòng lỗi chưa được nhập."
                : "Dòng lỗi sẽ bị bỏ qua, các dòng khác vẫn nhập."}
            </span>
          )}
          <button
            type="button"
            className={styles.btnGhost}
            disabled={!!dangLam}
            onClick={() => input.current?.click()}
          >
            Chọn file khác
          </button>
          {daNhap ? (
            <button type="button" className={styles.btnPrimary} onClick={onClose}>
              Đóng
            </button>
          ) : (
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={!coViec || !!dangLam}
              onClick={() => file && void chay(file, { preview: false, updateExisting: capNhat })}
            >
              {dangLam || (coViec ? "Nhập vào phần mềm" : "Không có gì mới để nhập")}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}

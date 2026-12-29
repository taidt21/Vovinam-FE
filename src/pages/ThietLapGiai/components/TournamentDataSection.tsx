import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { apiGet, apiSendFile } from "../../../lib/api/api";
import DownloadDataButton from "./DownloadDataButton";
import styles from "../ThietLapGiai.module.scss";

export default function TournamentDataSection() {
  const [empty, setEmpty] = useState<boolean | null>(null);
  const [importing, setImporting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const checkEmpty = () =>
    apiGet<{ trong: boolean }>("/admin/du-lieu/trang-thai")
      .then((r) => setEmpty(r.trong))
      .catch(() => setEmpty(null));

  // Kiểm tra lại khi quay về trang, vì dữ liệu có thể vừa được thêm ở nơi khác.
  useEffect(() => {
    void checkEmpty();
    window.addEventListener("focus", checkEmpty);
    return () => window.removeEventListener("focus", checkEmpty);
  }, []);

  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 8 * 1024 ** 3) {
      window.alert("Tệp vượt giới hạn nhập 8 GiB.");
      return;
    }
    setImporting(true);
    try {
      await apiSendFile("/admin/du-lieu", file);
      window.location.reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Chưa nhập được dữ liệu.");
      setImporting(false);
      void checkEmpty();
    }
  };

  return (
    <div className={styles.twoCards}>
      <section className={`${styles.card} ${styles.dataCard}`}>
        <div>
          <h2 className={styles.cardTitle}>Tải dữ liệu về máy</h2>
          <p className={styles.hint}>
            Lưu thông tin giải, đoàn, VĐV, sơ đồ, điểm, nhật ký trận và ảnh thành một tệp JSON.
            Tệp có thông tin cá nhân của VĐV, không gồm tài khoản đăng nhập. Giới hạn 8 GiB.
          </p>
        </div>
        <DownloadDataButton />
      </section>

      <section className={`${styles.card} ${styles.dataCard}`}>
        <div>
          <h2 className={styles.cardTitle}>Nhập lại giải đã lưu</h2>
          <p className={styles.hint}>
            {empty === false
              ? "Phần mềm đang có dữ liệu nên chưa nhập được. Hãy tải dữ liệu hiện tại về, rồi xóa toàn bộ ở mục bên dưới."
              : "Chọn tệp JSON đã tải về trước đây để xem lại giải. Chỉ nhập được khi phần mềm đang trống."}
          </p>
        </div>
        <button
          type="button"
          className={styles.btnGhost}
          onClick={() => input.current?.click()}
          disabled={empty === false || importing}
        >
          <Upload size={16} /> {importing ? "Đang nhập..." : "Nhập dữ liệu"}
        </button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className={styles.hiddenFileInput}
          onChange={importFile}
        />
      </section>
    </div>
  );
}

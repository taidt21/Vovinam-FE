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
    <section className={styles.card}>
      <div className={styles.eventsHead}>
        <h2 className={styles.cardTitle}>Dữ liệu giải</h2>
        <div className={styles.dataActions}>
          <DownloadDataButton />
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => input.current?.click()}
            disabled={empty === false || importing}
            title={empty === false ? "Chỉ nhập được khi phần mềm đang trống dữ liệu" : undefined}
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
        </div>
      </div>
      <p className={styles.hint}>
        Tải thông tin giải, đoàn, VĐV, sơ đồ, điểm, nhật ký trận và ảnh thành một tệp JSON để lưu
        lại. Tệp có thông tin cá nhân của VĐV, không gồm tài khoản đăng nhập.
      </p>
      <p className={styles.hint}>
        {empty === false
          ? "Muốn nhập một giải cũ để xem lại, phần mềm phải đang trống. Hãy tải dữ liệu hiện tại về rồi dùng Reset toàn bộ dữ liệu ở dưới."
          : "Phần mềm đang trống thì nhập được tệp đã tải về để xem lại giải."}
      </p>
    </section>
  );
}

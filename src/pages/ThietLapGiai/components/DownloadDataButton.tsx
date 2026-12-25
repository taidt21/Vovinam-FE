import { useState } from "react";
import { Download } from "lucide-react";
import { apiDownload, apiGet } from "../../../lib/api/api";
import styles from "../ThietLapGiai.module.scss";

export default function DownloadDataButton() {
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    try {
      const [data, giai] = await Promise.all([
        apiDownload("/admin/du-lieu"),
        apiGet<{ ten: string }>("/tournament"),
      ]);
      // Bỏ ký tự Windows không cho đặt tên tệp.
      const ten = giai.ten.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim() || "Giải";
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(data);
      link.download = `${ten} ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}h${pad(now.getMinutes())}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Chưa tải được dữ liệu.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button type="button" className={styles.btnPrimary} onClick={download} disabled={loading}>
      <Download size={16} /> {loading ? "Đang tải..." : "Tải toàn bộ dữ liệu"}
    </button>
  );
}

/** @format */

import { useEffect, useRef, useState } from "react";
import { Upload, Trash2 } from "lucide-react";
import {
  fetchTheVdvLogos,
  uploadTheVdvLogo,
  deleteTheVdvLogo,
  type TheVdvLogoWire,
} from "../../../lib/api/theVdvLogosApi";
import styles from "../ThietLapGiai.module.scss";

export default function TheVdvLogosSection() {
  const [logos, setLogos] = useState<TheVdvLogoWire[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadLogos = () =>
    fetchTheVdvLogos()
      .then((list) => {
        setLogos(list);
        setLoadFailed(false);
      })
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadLogos();
  }, []);

  const chonFile = () => fileInputRef.current?.click();

  const onFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // cho chọn lại đúng file đó lần nữa nếu cần
    if (!file) return;
    setUploading(true);
    try {
      const logo = await uploadTheVdvLogo(file);
      setLogos((prev) => [...prev, logo]);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Tải logo thất bại");
    } finally {
      setUploading(false);
    }
  };

  const doDelete = async (logo: TheVdvLogoWire) => {
    if (!window.confirm("Xoá logo này khỏi thẻ VĐV?")) return;
    try {
      await deleteTheVdvLogo(logo.id);
      setLogos((prev) => prev.filter((l) => l.id !== logo.id));
    } catch {
      window.alert("Xoá logo thất bại");
    }
  };

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <div>
          <h2 className={styles.cardTitle}>Logo trên thẻ</h2>
          <p className={styles.hint}>
            Xếp thành một hàng phía trên mọi loại thẻ, theo thứ tự thêm vào. Càng nhiều logo thì
            mỗi logo càng nhỏ.
          </p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.btnGhost}
            onClick={chonFile}
            disabled={uploading}
          >
            <Upload size={16} /> {uploading ? "Đang tải..." : "Thêm logo"}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className={styles.hiddenFileInput}
          onChange={onFileChosen}
        />
      </div>

      {loading ? (
        <div className={styles.emptyState}>Đang tải...</div>
      ) : loadFailed ? (
        <div className={styles.emptyState} role="alert">
          <strong>Không tải được danh sách logo</strong>
          <span>Các logo đã thêm vẫn còn. Kiểm tra kết nối với máy chủ rồi thử lại.</span>
          <button type="button" className={styles.btnGhost} onClick={loadLogos}>
            Thử lại
          </button>
        </div>
      ) : logos.length === 0 ? (
        <div className={styles.emptyState}>Chưa có logo nào</div>
      ) : (
        <div className={styles.logoList}>
          {logos.map((logo) => (
            <div key={logo.id} className={styles.logoItem}>
              <img src={logo.duongDan} alt="Logo" />
              <div className={styles.rowActions}>
                <button
                  type="button"
                  onClick={() => doDelete(logo)}
                  aria-label="Xoá logo"
                  className={styles.dangerBtn}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

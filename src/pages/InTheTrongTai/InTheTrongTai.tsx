import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, Upload } from "lucide-react";
import {
  fetchTrongTai,
  createTrongTai,
  updateTrongTai,
  deleteTrongTai,
  uploadTrongTaiAnh,
  type TrongTaiWire,
} from "../../lib/api/trongTaiApi";
import theTrongTaiBg from "../../assets/the-trong-tai.jpg";
import FittedName from "../../components/FittedName/FittedName";
import sharedStyles from "../../styles/theCard.module.scss";
import styles from "./InTheTrongTai.module.scss";
import CardPrintControls from "../../components/CardPrinting/CardPrintControls";
import { useCardBranding } from "../../components/CardPrinting/useCardBranding";
import CardPhoto from "../../components/CardPrinting/CardPhoto";

export default function InTheTrongTai() {
  const [list, setList] = useState<TrongTaiWire[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { tieuDeThe, logos } = useCardBranding();

  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [hoTenMoi, setHoTenMoi] = useState("");
  const [dangThem, setDangThem] = useState(false);

  useEffect(() => {
    fetchTrongTai()
      .then(setList)
      .catch(() => setLoadError("Không tải được dữ liệu — kiểm tra backend đã chạy chưa"))
      .finally(() => setLoading(false));
  }, []);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...list]
      .filter((t) => !q || t.hoTen.toLowerCase().includes(q))
      .sort((a, b) => a.hoTen.localeCompare(b.hoTen, "vi"));
  }, [list, search]);

  // Sửa Đơn vị ngay tại đây (không có màn nào khác để nhập) — cập nhật
  // state trước cho gõ mượt, lưu thật xuống server lúc rời khỏi ô (blur)
  // thay vì gọi API theo từng phím gõ.
  const suaDonVi = (id: string, donVi: string) => {
    setList((prev) => prev.map((t) => (t.id === id ? { ...t, donVi } : t)));
  };
  const luuDonVi = async (t: TrongTaiWire) => {
    try {
      await updateTrongTai(t.id, {
        hoTen: t.hoTen,
        courtId: t.courtId,
        thuTuGiamDinh: t.thuTuGiamDinh,
        donVi: t.donVi,
      });
    } catch {
      window.alert("Lưu đơn vị thất bại — thử lại.");
    }
  };

  const chonAnh = async (t: TrongTaiWire, file: File) => {
    setUploadingId(t.id);
    try {
      const updated = await uploadTrongTaiAnh(t.id, file);
      setList((prev) => prev.map((x) => (x.id === t.id ? updated : x)));
    } catch {
      window.alert("Tải ảnh thất bại — thử lại.");
    } finally {
      setUploadingId(null);
    }
  };

  // Sân gán tự động ở BACKEND (chia đều vòng tròn qua các sân hiện có)
  // — xem TrongTaiController.Create, không tự đoán ở đây nữa để tránh
  // race condition (bấm "Thêm" trước khi trang tải xong danh sách sân).
  const themMoi = async () => {
    if (!hoTenMoi.trim()) return;
    setDangThem(true);
    try {
      const created = await createTrongTai({
        hoTen: hoTenMoi.trim(),
        courtId: null,
        thuTuGiamDinh: null,
        donVi: null,
      });
      setList((prev) => [...prev, created]);
      setHoTenMoi("");
    } catch {
      window.alert("Thêm trọng tài thất bại — thử lại.");
    } finally {
      setDangThem(false);
    }
  };

  const xoa = async (t: TrongTaiWire) => {
    if (!window.confirm(`Xoá "${t.hoTen}" khỏi danh sách trọng tài?`)) return;
    try {
      await deleteTrongTai(t.id);
      setList((prev) => prev.filter((x) => x.id !== t.id));
    } catch {
      window.alert("Xoá thất bại — thử lại.");
    }
  };

  if (loading)
    return (
      <div className={sharedStyles.page}>
        <p className={sharedStyles.hint}>Đang tải dữ liệu...</p>
      </div>
    );
  if (loadError)
    return (
      <div className={sharedStyles.page}>
        <p className={sharedStyles.hint}>{loadError}</p>
      </div>
    );

  return (
    <div className={sharedStyles.page}>
      <div className={sharedStyles.toolbar}>
        <div className={sharedStyles.addBox}>
          <input
            placeholder="Họ và tên trọng tài mới..."
            value={hoTenMoi}
            onChange={(e) => setHoTenMoi(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void themMoi();
              }
            }}
          />
          <button
            className={sharedStyles.btnPrimary}
            onClick={themMoi}
            disabled={dangThem || !hoTenMoi.trim()}
          >
            <Plus size={16} /> {dangThem ? "Đang thêm..." : "Thêm"}
          </button>
        </div>

        <div className={sharedStyles.searchBox}>
          <Search size={14} />
          <input
            placeholder="Tìm theo tên trọng tài..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <CardPrintControls
          sorted={sorted}
          cardRefs={cardRefs}
          filename="the-trong-tai.pdf"
          background={theTrongTaiBg}
        />
      </div>

      {sorted.length === 0 && (
        <p className={sharedStyles.hint}>Chưa có trọng tài nào trong danh sách.</p>
      )}

      <div className={sharedStyles.cardGrid}>
        {sorted.map((t) => (
          <div key={t.id} className={sharedStyles.cardWrap}>
            <div
              ref={(el) => {
                if (el) cardRefs.current.set(t.id, el);
              }}
              className={sharedStyles.card}
            >
              <img src={theTrongTaiBg} alt="" className={sharedStyles.cardBg} />
              {tieuDeThe.trim() && <div className={sharedStyles.tieuDe}>{tieuDeThe}</div>}
              {logos.length > 0 && (
                <div className={sharedStyles.logoRow}>
                  {logos.map((logo) => (
                    <img
                      key={logo.id}
                      src={logo.duongDan}
                      alt=""
                      className={sharedStyles.logoAnh}
                    />
                  ))}
                </div>
              )}
              <div className={styles.photoBox}>
                <CardPhoto name={t.hoTen} photoUrl={t.anhDaiDien} />
              </div>
              <FittedName
                name={t.hoTen}
                className={`${sharedStyles.field} ${styles.fieldHoTen}`}
              />
              <FittedName
                name={t.donVi ?? ""}
                className={`${sharedStyles.field} ${styles.fieldDonVi}`}
              />
            </div>

            <input
              className={sharedStyles.textInput}
              placeholder="Đơn vị..."
              value={t.donVi ?? ""}
              onChange={(e) => suaDonVi(t.id, e.target.value)}
              onBlur={() => luuDonVi(t)}
            />
            <div className={sharedStyles.cardActions}>
              <label className={sharedStyles.uploadAnhBtn}>
                <Upload size={13} />
                {uploadingId === t.id ? "Đang tải..." : "Đổi ảnh"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) chonAnh(t, file);
                  }}
                />
              </label>
              <button
                className={sharedStyles.deleteBtn}
                onClick={() => xoa(t)}
                aria-label={`Xoá ${t.hoTen}`}
                title={`Xoá ${t.hoTen}`}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

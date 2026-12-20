import { useState, useEffect, type RefObject } from "react";
import { Download } from "lucide-react";
import { exportCards, type ExportProgress } from "../../lib/pdf/cards/exportCards";
import {
  cardLayout,
  THE_RONG_MAC_DINH,
  THE_CAO_MAC_DINH,
  THE_KICH_THUOC_MIN,
  TY_LE_THE_MAC_DINH,
  A4_RONG_MM,
  A4_CAO_MM,
  LE_TOI_THIEU_MM,
} from "../../lib/pdf/cards/layout";
import sharedStyles from "../../styles/theCard.module.scss";

interface Props {
  sorted: readonly { id: string }[];
  cardRefs: RefObject<Map<string, HTMLDivElement>>;
  filename: string;
  background?: string;
  errorMessage?: string;
}

export default function CardPrintControls({
  sorted,
  cardRefs,
  filename,
  background,
  errorMessage = "Xuất PDF thất bại — thử lại, hoặc báo lỗi này lại nếu vẫn không được.",
}: Props) {
  const [exporting, setExporting] = useState(false);
  const [exportTien, setExportTien] = useState<ExportProgress | null>(null);
  const [exportLoi, setExportLoi] = useState<string | null>(null);
  const [cardWmm, setCardWmm] = useState(THE_RONG_MAC_DINH);
  const [cardHmm, setCardHmm] = useState(THE_CAO_MAC_DINH);
  const [tyLeThe, setTyLeThe] = useState(TY_LE_THE_MAC_DINH);

  // Mẫu cán bộ đoàn sử dụng tỷ lệ cố định. Hai mẫu còn lại đo lại ảnh nền khi tải xong.
  useEffect(() => {
    if (!background) return;
    const img = new Image();
    img.onload = () => setTyLeThe(img.naturalWidth / img.naturalHeight);
    img.src = background;
    return () => {
      img.onload = null;
    };
  }, [background]);

  const layout = cardLayout(cardWmm, cardHmm);
  const { cols, rows, moiTrang } = layout;

  const xuatPDF = async () => {
    setExportLoi(null);
    setExporting(true);
    setExportTien({ da: 0, tong: sorted.length });
    try {
      await exportCards(sorted, cardRefs, layout, filename, setExportTien);
    } catch {
      setExportLoi(errorMessage);
    } finally {
      setExporting(false);
      setExportTien(null);
    }
  };

  return (
    <>
      <div className={sharedStyles.sizeBox}>
        <span>Kích thước thẻ</span>
        <input
          type="number"
          className={sharedStyles.sizeInput}
          value={cardWmm}
          min={THE_KICH_THUOC_MIN}
          max={A4_RONG_MM - 2 * LE_TOI_THIEU_MM}
          step={0.5}
          onChange={(e) => {
            const v = Number(e.target.value);
            setCardWmm(v);
            // Đổi Rộng thì tính lại Cao theo đúng tỉ lệ ảnh mẫu (nhân
            // theo tỉ lệ, không phải cộng thêm bằng đúng số Rộng vừa
            // tăng) — khỏi nhẩm tay.
            setCardHmm(Math.round((v / tyLeThe) * 10) / 10);
          }}
          aria-label="Chiều rộng thẻ (mm)"
        />
        <span>×</span>
        <input
          type="number"
          className={sharedStyles.sizeInput}
          value={cardHmm}
          min={THE_KICH_THUOC_MIN}
          max={A4_CAO_MM - 2 * LE_TOI_THIEU_MM}
          step={0.5}
          onChange={(e) => setCardHmm(Number(e.target.value))}
          aria-label="Chiều cao thẻ (mm) — sửa riêng, không đổi Rộng"
        />
        <span>mm</span>
        <span className={sharedStyles.sizeHint}>
          → {cols}×{rows} = {moiTrang} thẻ/trang
        </span>
      </div>

      <button
        className={sharedStyles.exportBtn}
        onClick={xuatPDF}
        disabled={exporting || sorted.length === 0}
      >
        <Download size={16} />
        {exporting
          ? `Đang xuất... (${exportTien?.da ?? 0}/${exportTien?.tong ?? 0})`
          : `Tải file PDF (${sorted.length} thẻ · ${Math.ceil(
              sorted.length / moiTrang,
            )} trang)`}
      </button>
      {exportLoi && <p className={sharedStyles.exportLoi}>{exportLoi}</p>}
    </>
  );
}

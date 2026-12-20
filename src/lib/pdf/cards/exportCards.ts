import { KHE_HO_MM, type cardLayout } from "./layout";
export type ExportProgress = { da: number; tong: number };

// Đường kẻ đứt ở đúng giữa khe hở — cắt theo đó là đều tay, không cần đo.
function veKeCat(
  doc: import("jspdf").jsPDF,
  pageW: number,
  pageH: number,
  marginX: number,
  marginY: number,
  cardW: number,
  cardH: number,
  cols: number,
  rows: number,
) {
  doc.setDrawColor(200);
  doc.setLineWidth(0.15);
  doc.setLineDashPattern([1, 1], 0);
  for (let c = 1; c < cols; c++) {
    const x = marginX + c * cardW + (c - 0.5) * KHE_HO_MM;
    doc.line(x, 0, x, pageH);
  }
  for (let r = 1; r < rows; r++) {
    const y = marginY + r * cardH + (r - 0.5) * KHE_HO_MM;
    doc.line(0, y, pageW, y);
  }
  doc.setLineDashPattern([], 0);
}

export async function exportCards(
  sorted: readonly { id: string }[],
  cardRefs: { current: ReadonlyMap<string, HTMLDivElement> },
  { cols, rows, cardW, cardH, moiTrang }: ReturnType<typeof cardLayout>,
  filename: string,
  onProgress: (value: ExportProgress) => void,
) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // Canh giữa cả khối thẻ trên trang — nhét được bao nhiêu cột/hàng
  // theo đúng kích thước thẻ thì phần lề dư ra chia đều 2 bên, thay
  // vì dồn hết về 1 góc.
  const contentW = cols * cardW + (cols - 1) * KHE_HO_MM;
  const marginX = (pageW - contentW) / 2;
  const contentH = rows * cardH + (rows - 1) * KHE_HO_MM;
  const marginY = (pageH - contentH) / 2;

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const el = cardRefs.current.get(a.id);
    if (!el) continue;

    const viTri = i % moiTrang;
    if (viTri === 0) {
      if (i > 0) doc.addPage();
      veKeCat(doc, pageW, pageH, marginX, marginY, cardW, cardH, cols, rows);
    }

    // Trước đây scale cố định x3 nhân với đúng kích thước đang HIỂN
    // THỊ trên màn hình (ô xem trước nhỏ gọn cho dễ lướt danh sách,
    // tầm 260-400px) — nên ảnh chụp ra chỉ tầm 900-1200px, quy ra
    // chưa tới 120 DPI khi in, rõ mờ dù ảnh mẫu gốc tới 3329x4616px.
    // Giờ tính lại scale để LUÔN đạt đúng 300 DPI theo đúng kích
    // thước MM đang chọn để in (cardW), không phụ thuộc màn hình
    // đang hiện to hay nhỏ — cỡ nào cũng ra đúng chất lượng in thật.
    const rongHienThiPx = el.getBoundingClientRect().width || 1;
    const rongMucTieuPx = (cardW / 25.4) * 300; // 300 DPI
    const scale = Math.min(10, Math.max(1, rongMucTieuPx / rongHienThiPx));

    const canvas = await html2canvas(el, {
      scale,
      backgroundColor: "#ffffff",
      useCORS: true,
    });
    const imgData = canvas.toDataURL("image/png");

    const cot = viTri % cols;
    const hang = Math.floor(viTri / cols);
    const oX = marginX + cot * (cardW + KHE_HO_MM);
    const oY = marginY + hang * (cardH + KHE_HO_MM);

    // Rộng x Cao nhập ở trên LÀ kích thước của cả thẻ, không phải 1
    // khung ngoài chứa thẻ nhỏ hơn bên trong — nên phủ kín đúng ô,
    // không canh-giữa-chừa-trắng theo tỉ lệ ảnh nữa. Đổi Rộng thì
    // Cao đã tự tính đúng tỉ lệ nên bình thường không méo; nếu tự
    // sửa riêng Cao lệch tỉ lệ thì đây là lúc thẻ co giãn theo đúng
    // số đã nhập, không còn phần thừa/thiếu nào.
    doc.addImage(imgData, "PNG", oX, oY, cardW, cardH, undefined, "FAST");

    onProgress({ da: i + 1, tong: sorted.length });
  }

  doc.save(filename);
}

import type { CompetitionEvent } from "../../types";
import { bracketTitle } from "../../lib/utils/printTitles";

export async function exportBrackets(
  events: readonly CompetitionEvent[],
  elements: ReadonlyMap<string, HTMLDivElement>,
  onProgress: (progress: { da: number; tong: number }) => void,
) {
  const [{ default: html2canvas }, { jsPDF }, { dangKyFontVN }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
    import("../../lib/pdf/robotoVietnamese"),
  ]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  dangKyFontVN(doc);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const titleSpace = 14;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const el = elements.get(ev.id);
    if (!el) throw new Error("Thiếu sơ đồ của " + ev.tenDayDu);

    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: "#ffffff",
    });
    const imgData = canvas.toDataURL("image/png");

    if (i > 0) doc.addPage();

    doc.setFontSize(13);
    doc.setFont("RobotoVN", "bold");
    doc.text(bracketTitle(ev, " - "), margin, margin);

    const availW = pageW - margin * 2;
    const availH = pageH - margin - titleSpace;
    const tiLe = canvas.width / canvas.height;
    let w = availW;
    let h = w / tiLe;
    if (h > availH) {
      h = availH;
      w = h * tiLe;
    }
    doc.addImage(imgData, "PNG", margin, margin + titleSpace, w, h, undefined, "FAST");

    onProgress({ da: i + 1, tong: events.length });
  }

  doc.save("so-do-doi-khang.pdf");
}

import type { CompetitionEvent, Match } from "../../types";
import { numberDoiKhangMatches } from "../../lib/domain/bracket";
import { formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import { gioiTinhLabel } from "../../lib/pdf/scheduleLabels";
import {
  nhanVong,
  tenHangCan,
  mauVong,
  MAU_HANG_CAN,
  RGB_DO,
  RGB_XANH,
  RGB_TEAM,
  type VdvSide,
} from "./presentation";

interface Schedule {
  nhomTuoiList: CompetitionEvent["nhomTuoi"][];
  doiKhangNumbered: ReturnType<typeof numberDoiKhangMatches>;
  vdvSide: (
    id: string | null,
    event: CompetitionEvent,
    match: Match,
    mau: "do" | "xanh",
  ) => VdvSide;
}
export async function exportSchedule({ nhomTuoiList, doiKhangNumbered, vdvSide }: Schedule) {
  const [{ jsPDF }, { autoTable }, { dangKyFontVN }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    import("../../lib/pdf/robotoVietnamese"),
  ]);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  dangKyFontVN(doc);

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const tableW = pageW - margin * 2;

  // Các giá trị dưới đây bám theo SCSS của preview web:
  // - xanh: header + góc xanh
  // - vàng nhạt: tiêu đề nhóm tuổi + zebra row
  // - xám: border/text phụ
  // - kích thước badge quy đổi gần tương đương px -> mm/pt
  const PDF_THEME = {
    text: [26, 26, 26] as const,
    muted: RGB_TEAM,
    border: [199, 193, 207] as const,
    unitText: [65, 70, 80] as const,
    genderText: [63, 57, 71] as const,
    // Header thông tin (# / Vòng / Hạng cân / Giới tính) dùng vàng trung tính.
    // Hai nhóm góc ĐỎ / XANH vẫn override bằng màu góc tương ứng ở head bên dưới.
    headerBg: [212, 167, 44] as const,
    headerText: [26, 26, 26] as const,
    groupBg: [249, 244, 228] as const,
    groupBorder: [236, 216, 160] as const,
    alternateRowBg: [253, 250, 243] as const,
    bodyBg: [255, 255, 255] as const,
    titleFont: 24,
    groupFont: 10.5,
    bodyFont: 9.75,
    headerFont: 9,
    badgeFont: 9.75,
    badgeHeight: 7,
    badgePadX: 2.7,
    rowHeight: 13,
  };

  let y = margin + 5;

  const canhBaoTran = (chieuCaoCanDung: number) => {
    if (y + chieuCaoCanDung > pageH - margin) {
      doc.addPage();
      y = margin + 5;
    }
  };

  // Tiêu đề: trên web là 26-34px/900; PDF dùng 24pt để giữ cùng nhịp thị giác.
  doc.setFont("RobotoVN", "bold");
  doc.setFontSize(PDF_THEME.titleFont);
  doc.setTextColor(PDF_THEME.text[0], PDF_THEME.text[1], PDF_THEME.text[2]);
  doc.text("Lịch thi đấu đối kháng", margin, y);
  y += 11;

  if (doiKhangNumbered.length === 0) {
    doc.setFontSize(10);
    doc.setFont("RobotoVN", "normal");
    doc.setTextColor(PDF_THEME.muted[0], PDF_THEME.muted[1], PDF_THEME.muted[2]);
    doc.text("Chưa có nội dung đối kháng nào đã bốc thăm.", margin, y);
  } else {
    for (const nt of nhomTuoiList) {
      const items = doiKhangNumbered.filter((x) => x.event.nhomTuoi === nt);
      if (items.length === 0) continue;

      // Một title bar giống .ntTitle trên web, thay vì chỉ vẽ text trần.
      canhBaoTran(30);
      const ntH = 8.5;
      doc.setFillColor(PDF_THEME.groupBg[0], PDF_THEME.groupBg[1], PDF_THEME.groupBg[2]);
      doc.rect(margin, y, tableW, ntH, "F");
      doc.setDrawColor(
        PDF_THEME.groupBorder[0],
        PDF_THEME.groupBorder[1],
        PDF_THEME.groupBorder[2],
      );
      doc.setLineWidth(0.25);
      doc.line(margin, y + ntH, margin + tableW, y + ntH);

      doc.setFont("RobotoVN", "bold");
      doc.setFontSize(PDF_THEME.groupFont);
      doc.setTextColor(PDF_THEME.text[0], PDF_THEME.text[1], PDF_THEME.text[2]);
      doc.text(formatEventNhomTuoi(nt).toUpperCase(), margin + 4, y + ntH / 2 + 0.2, {
        baseline: "middle",
      });
      y += ntH;

      // Bốn cột thi đấu giống mẫu in: ĐỎ(VĐV + ĐƠN VỊ) và
      // XANH(VĐV + ĐƠN VỊ). Các cột thông tin bên trái được thu gọn,
      // phần chiều rộng còn lại chia đều cho hai góc đấu; trong mỗi góc
      // VĐV rộng hơn ĐƠN VỊ để tên dài ít bị xuống dòng.
      const fixedW = 11 + 27 + 24 + 38;
      const sideW = (tableW - fixedW) / 2;
      const athleteW = sideW * 0.58;
      const teamW = sideW - athleteW;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        tableWidth: tableW,
        theme: "grid",
        styles: {
          font: "RobotoVN",
          fontSize: PDF_THEME.bodyFont,
          cellPadding: { top: 2.5, right: 2.2, bottom: 2.5, left: 2.2 },
          lineColor: [...PDF_THEME.border],
          lineWidth: 0.3,
          textColor: [...PDF_THEME.text],
          valign: "middle",
          minCellHeight: 12.5,
          overflow: "linebreak",
        },
        headStyles: {
          fillColor: [...PDF_THEME.headerBg],
          textColor: [...PDF_THEME.headerText],
          fontSize: PDF_THEME.headerFont,
          fontStyle: "bold",
          minCellHeight: 8.5,
          valign: "middle",
          halign: "center",
          lineColor: [...PDF_THEME.border],
          lineWidth: 0.3,
        },
        alternateRowStyles: { fillColor: [...PDF_THEME.alternateRowBg] },
        columnStyles: {
          0: { cellWidth: 11, halign: "center", fontStyle: "bold" },
          1: { cellWidth: 27, halign: "center" },
          2: { cellWidth: 38, halign: "center" },
          3: {
            cellWidth: 24,
            halign: "center",
            fontStyle: "bold",
            textColor: [...PDF_THEME.genderText],
          },
          4: { cellWidth: athleteW, halign: "left" },
          5: { cellWidth: teamW, halign: "left" },
          6: { cellWidth: athleteW, halign: "left" },
          7: { cellWidth: teamW, halign: "left" },
        },
        head: [
          [
            { content: "#", rowSpan: 2 },
            { content: "VÒNG", rowSpan: 2 },
            { content: "HẠNG CÂN", rowSpan: 2 },
            { content: "GIỚI TÍNH", rowSpan: 2 },
            {
              content: "ĐỎ",
              colSpan: 2,
              styles: {
                fillColor: [...RGB_DO],
                textColor: [255, 255, 255],
                halign: "center",
                fontStyle: "bold",
              },
            },
            {
              content: "XANH",
              colSpan: 2,
              styles: {
                fillColor: [...RGB_XANH],
                textColor: [255, 255, 255],
                halign: "center",
                fontStyle: "bold",
              },
            },
          ],
          [
            {
              content: "VĐV",
              styles: {
                fillColor: [...RGB_DO],
                textColor: [255, 255, 255],
              },
            },
            {
              content: "ĐƠN VỊ",
              styles: {
                fillColor: [...RGB_DO],
                textColor: [255, 255, 255],
              },
            },
            {
              content: "VĐV",
              styles: {
                fillColor: [...RGB_XANH],
                textColor: [255, 255, 255],
              },
            },
            {
              content: "ĐƠN VỊ",
              styles: {
                fillColor: [...RGB_XANH],
                textColor: [255, 255, 255],
              },
            },
          ],
        ],
        body: items.map(({ event, match, so }) => {
          const doSide = vdvSide(match.athleteRedId, event, match, "do");
          const xanhSide = vdvSide(match.athleteBlueId, event, match, "xanh");
          return [
            String(so),
            nhanVong(match.vong),
            tenHangCan(event.ten, event.gioiTinh),
            gioiTinhLabel(event.gioiTinh),
            doSide.ten,
            doSide.doi ?? "",
            xanhSide.ten,
            xanhSide.doi ?? "",
          ];
        }),

        didParseCell: (data) => {
          if (data.section !== "body") return;
          const idx = data.column.index;

          if (idx === 4) {
            data.cell.styles.textColor = [...RGB_DO];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fontSize = 11;
          } else if (idx === 6) {
            data.cell.styles.textColor = [...RGB_XANH];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fontSize = 11;
          } else if (idx === 3) {
            data.cell.styles.textColor = [...PDF_THEME.genderText];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fontSize = 9.8;
          } else if (idx === 5 || idx === 7) {
            data.cell.styles.textColor = [...PDF_THEME.unitText];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fontSize = 9.4;
          }
        },

        // Vòng và Hạng cân vẫn giữ badge như preview web.
        didDrawCell: (data) => {
          if (data.section !== "body") return;
          const idx = data.column.index;
          if (idx !== 1 && idx !== 2) return;

          const rowBg: readonly [number, number, number] =
            data.row.index % 2 === 1 ? PDF_THEME.alternateRowBg : PDF_THEME.bodyBg;
          const text = String(data.cell.raw ?? "").trim();
          if (!text) return;

          const mau = idx === 1 ? mauVong(text) : MAU_HANG_CAN;
          const vienThoi = idx === 2;

          // didDrawCell chạy sau khi autoTable đã vẽ ô. Nếu tô "F" toàn ô
          // thì phần fill này sẽ che luôn đường grid của autoTable, vì vậy
          // vẽ lại cả nền + viền để cột Vòng/Hạng cân không bị mất border.
          doc.setFillColor(rowBg[0], rowBg[1], rowBg[2]);
          doc.setDrawColor(PDF_THEME.border[0], PDF_THEME.border[1], PDF_THEME.border[2]);
          doc.setLineWidth(0.3);
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, "FD");

          doc.setFont("RobotoVN", "bold");
          doc.setFontSize(PDF_THEME.badgeFont);
          const textW = doc.getTextWidth(text);
          const badgeW = Math.min(textW + PDF_THEME.badgePadX * 2, data.cell.width - 2);
          const badgeH = PDF_THEME.badgeHeight;
          const bx = data.cell.x + (data.cell.width - badgeW) / 2;
          const by = data.cell.y + (data.cell.height - badgeH) / 2;
          const radius = badgeH / 2;

          if (vienThoi) {
            doc.setDrawColor(mau.bg[0], mau.bg[1], mau.bg[2]);
            doc.setLineWidth(0.4);
            doc.roundedRect(bx, by, badgeW, badgeH, radius, radius, "S");
          } else {
            doc.setFillColor(mau.bg[0], mau.bg[1], mau.bg[2]);
            doc.roundedRect(bx, by, badgeW, badgeH, radius, radius, "F");
          }

          doc.setTextColor(mau.text[0], mau.text[1], mau.text[2]);
          doc.text(text, bx + badgeW / 2, by + badgeH / 2 + 0.15, {
            align: "center",
            baseline: "middle",
          });
        },
      });

      y =
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6.5;
    }
  }

  doc.save("lich-thi-dau-doi-khang.pdf");
}

import type { Athlete, AthleteRecord, CompetitionEvent, Squad } from "../../types";
import { formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import { teamName } from "../../lib/domain/performanceOrders";
import { gioiTinhLabel } from "../../lib/pdf/scheduleLabels";

interface Schedule {
  nhomTuoiList: CompetitionEvent["nhomTuoi"][];
  quyenEventsReady: CompetitionEvent[];
  squadOrderByEvent: Record<string, Squad[]>;
  orderByEvent: Record<string, Athlete[]>;
  teams: { id: string; ten: string }[];
  squadTeamOf: (s: Squad) => string;
  squadMembers: (s: Squad) => AthleteRecord[];
}

export async function exportSchedule({
  nhomTuoiList,
  quyenEventsReady,
  squadOrderByEvent,
  orderByEvent,
  teams,
  squadTeamOf,
  squadMembers,
}: Schedule) {
  const [{ jsPDF }, { autoTable }, { dangKyFontVN }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    import("../../lib/pdf/robotoVietnamese"),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  dangKyFontVN(doc);

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentW = pageW - margin * 2;
  let y = margin;

  const canhBaoTran = (chieuCaoCanDung: number) => {
    if (y + chieuCaoCanDung > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  doc.setFontSize(18);
  doc.setFont("RobotoVN", "bold");
  doc.setTextColor(45, 39, 63);
  doc.text("Lịch thi đấu quyền", margin, y);
  y += 10;

  if (quyenEventsReady.length === 0) {
    doc.setFontSize(10);
    doc.setFont("RobotoVN", "normal");
    doc.setTextColor(80, 80, 80);
    doc.text("Chưa có nội dung quyền nào sẵn sàng (đã bốc thăm/xếp thứ tự).", margin, y);
  } else {
    for (const nt of nhomTuoiList) {
      const eventList = quyenEventsReady.filter((e) => e.nhomTuoi === nt);
      if (eventList.length === 0) continue;

      canhBaoTran(18);
      doc.setFillColor(250, 246, 231);
      doc.setDrawColor(226, 205, 137);
      doc.roundedRect(margin, y - 4, contentW, 8, 1.5, 1.5, "FD");
      doc.setFontSize(11);
      doc.setFont("RobotoVN", "bold");
      doc.setTextColor(91, 72, 25);
      const nhomTuoiPdf = formatEventNhomTuoi(nt);
      const nhomTuoiPdfLabel =
        nhomTuoiPdf === "Hỗn hợp" ? `Nhóm tuổi: ${nhomTuoiPdf}` : nhomTuoiPdf;
      doc.text(nhomTuoiPdfLabel.toUpperCase(), margin + 3, y + 1);
      y += 10;

      for (const event of eventList) {
        const isTeam = event.hinhThucThi === "doi";
        const titleBg: [number, number, number] = isTeam ? [235, 246, 255] : [244, 240, 252];
        const titleBorder: [number, number, number] = isTeam
          ? [164, 205, 236]
          : [199, 181, 231];
        const titleText: [number, number, number] = isTeam ? [28, 91, 139] : [86, 60, 126];

        canhBaoTran(30);
        doc.setFillColor(titleBg[0], titleBg[1], titleBg[2]);
        doc.setDrawColor(titleBorder[0], titleBorder[1], titleBorder[2]);
        doc.roundedRect(margin, y, contentW, 11, 2, 2, "FD");

        doc.setFont("RobotoVN", "bold");
        doc.setFontSize(11);
        doc.setTextColor(titleText[0], titleText[1], titleText[2]);
        doc.text(event.ten, margin + 4, y + 5, { baseline: "middle" });

        doc.setFont("RobotoVN", "normal");
        doc.setFontSize(8.5);
        const suffix = `Giới tính: ${gioiTinhLabel(event.gioiTinh)} • ${isTeam ? "Đồng đội" : "Cá nhân"}`;
        doc.text(suffix, pageW - margin - 4, y + 5, {
          align: "right",
          baseline: "middle",
        });
        y += 13;

        if (!isTeam) {
          const individuals = orderByEvent[event.id] ?? [];
          autoTable(doc, {
            startY: y,
            margin: { left: margin, right: margin },
            theme: "grid",
            head: [["STT", "HỌ VÀ TÊN", "ĐƠN VỊ"]],
            body: individuals.map((a, index) => [
              String(index + 1),
              a.hoTen,
              teamName(a.teamId, teams),
            ]),
            styles: {
              font: "RobotoVN",
              fontSize: 10,
              cellPadding: { top: 3.2, right: 3, bottom: 3.2, left: 3 },
              // Grid rõ hơn để đồng bộ với bảng web.
              lineColor: [203, 196, 213],
              lineWidth: 0.28,
              valign: "middle",
              textColor: [43, 40, 52],
            },
            headStyles: {
              fillColor: [238, 233, 248],
              textColor: [76, 53, 116],
              fontStyle: "bold",
              halign: "center",
              lineColor: [174, 163, 188],
              lineWidth: 0.42,
            },
            alternateRowStyles: { fillColor: [251, 249, 254] },
            columnStyles: {
              0: { cellWidth: 15, halign: "center", fontStyle: "bold" },
              1: { cellWidth: 98 },
              2: { cellWidth: contentW - 113, halign: "center" },
            },
          });
        } else {
          const squads = squadOrderByEvent[event.id] ?? [];
          const body = squads.flatMap((s, squadIndex) => {
            const members = squadMembers(s);
            const rows = members.length > 0 ? members : [null];
            const rowSpan = rows.length;
            const team = squadTeamOf(s);

            return rows.map((member, memberIndex) => {
              if (memberIndex === 0) {
                return [
                  {
                    content: String(squadIndex + 1),
                    rowSpan,
                    styles: {
                      halign: "center" as const,
                      valign: "middle" as const,
                      fontStyle: "bold" as const,
                      fillColor: [240, 247, 253] as [number, number, number],
                    },
                  },
                  member?.hoTen ?? "—",
                  {
                    content: team,
                    rowSpan,
                    styles: {
                      halign: "center" as const,
                      valign: "middle" as const,
                      fontStyle: "bold" as const,
                      fillColor: [243, 248, 253] as [number, number, number],
                    },
                  },
                ];
              }

              // Hai ô STT/Đơn vị phía trên đang rowSpan nên dòng tiếp theo
              // chỉ cần nội dung Họ và tên; autoTable sẽ đặt vào cột còn trống.
              return [member?.hoTen ?? "—"];
            });
          });

          autoTable(doc, {
            startY: y,
            margin: { left: margin, right: margin },
            theme: "grid",
            head: [["STT", "HỌ VÀ TÊN", "ĐƠN VỊ"]],
            body,
            styles: {
              font: "RobotoVN",
              fontSize: 10,
              cellPadding: { top: 3.2, right: 3, bottom: 3.2, left: 3 },
              // Grid xanh-xám rõ hơn; đặc biệt đường ngăn HỌ VÀ TÊN / ĐƠN VỊ.
              lineColor: [189, 209, 223],
              lineWidth: 0.28,
              valign: "middle",
              textColor: [38, 48, 58],
            },
            headStyles: {
              fillColor: [228, 242, 252],
              textColor: [31, 84, 125],
              fontStyle: "bold",
              halign: "center",
              lineColor: [143, 184, 208],
              lineWidth: 0.42,
            },
            alternateRowStyles: { fillColor: [248, 252, 255] },
            columnStyles: {
              0: { cellWidth: 15, halign: "center" },
              1: { cellWidth: 98 },
              2: { cellWidth: contentW - 113, halign: "center" },
            },
          });
        }

        y =
          (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
      }

      y += 2;
    }
  }

  doc.save("lich-thi-dau-quyen.pdf");
}

import { useState } from "react";
import { importRegistrationExcel } from "../../../lib/api/registrationImportApi";

export function useRegistrationImport(reloadTeamsAndAthletes: () => Promise<void>) {
  const [showImportModal, setShowImportModal] = useState(false);
  const [imageWarnings, setImageWarnings] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  // Gửi nguyên workbook 3 sheet lên backend. Backend xử lý trong một lần:
  // Đơn vị + logo, VĐV + ảnh + nội dung và Cán bộ đoàn + ảnh.
  const handleImportConfirm = async (file: File, updateExisting: boolean) => {
    setImporting(true);
    try {
      const result = await importRegistrationExcel(file, updateExisting);
      const missingImages = result.canhBaoAnh ?? [];
      setImageWarnings(missingImages);
      setShowImportModal(false);
      let refreshNote = "";
      try {
        await reloadTeamsAndAthletes();
      } catch {
        refreshNote = "\nĐã lưu dữ liệu. Hãy tải lại trang để cập nhật danh sách.";
      }

      const warningPreview = result.canhBao.slice(0, 10);
      const warningText = warningPreview.length
        ? `\n\nCảnh báo:\n- ${warningPreview.join("\n- ")}${
            result.canhBao.length > warningPreview.length
              ? `\n... và ${result.canhBao.length - warningPreview.length} cảnh báo khác.`
              : ""
          }`
        : "";

      window.alert(
        `Import hoàn tất:\n` +
          `- Đơn vị: ${result.donVi} (${result.donViMoi} mới), logo: ${result.logoDonVi}\n` +
          `- VĐV mới: ${result.vdv}, cập nhật: ${result.vdvCapNhat}, ảnh VĐV: ${result.anhVdv}\n` +
          `- Cán bộ đoàn: ${result.canBo}, ảnh cán bộ: ${result.anhCanBo}\n` +
          `- Đăng ký thêm: ${result.dangKyNoiDung}\n` +
          `- Bỏ qua: ${result.boQua}` +
          (missingImages.length
            ? `\nCó ${missingImages.length} ảnh hoặc logo chưa tải được. Dữ liệu đã nhập. Xem chi tiết bên dưới.`
            : "") +
          warningText +
          refreshNote,
      );
    } catch (error) {
      window.alert(
        error instanceof Error ? `Import thất bại: ${error.message}` : "Import thất bại",
      );
    } finally {
      setImporting(false);
    }
  };
  return {
    showImportModal,
    setShowImportModal,
    imageWarnings,
    importing,
    handleImportConfirm,
  };
}

export type RegistrationImport = ReturnType<typeof useRegistrationImport>;

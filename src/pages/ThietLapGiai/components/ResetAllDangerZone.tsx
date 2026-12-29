import { useState } from "react";
import { Trash2 } from "lucide-react";
import Modal from "../../../components/Modal/Modal";
import DownloadDataButton from "./DownloadDataButton";
import { apiDelete } from "../../../lib/api/api";
import styles from "../ThietLapGiai.module.scss";

const RESET_CONFIRM_PHRASE = "XÓA HẾT";

export default function ResetAllDangerZone() {
  const [showModal, setShowModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [resetting, setResetting] = useState(false);

  const doReset = async () => {
    setResetting(true);
    try {
      await apiDelete("/admin/reset-all");
      window.location.reload();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Reset thất bại — kiểm tra backend đã chạy chưa",
      );
      setResetting(false);
    }
  };

  return (
    <section className={styles.dangerZone}>
      <div>
        <h2 className={styles.cardTitle}>Xóa toàn bộ dữ liệu</h2>
        <p className={styles.hint}>
          Xóa dữ liệu giải, ảnh, kết quả và cài đặt từng sân. Tài khoản Bàn thư ký được giữ lại.
          <strong> Không thể hoàn tác.</strong>
        </p>
      </div>
      <button type="button" className={styles.btnDanger} onClick={() => setShowModal(true)}>
        <Trash2 size={16} /> Xóa toàn bộ dữ liệu
      </button>

      {showModal && (
        <Modal title="Xác nhận xóa sạch dữ liệu" onClose={() => setShowModal(false)}>
          <div className={styles.modalForm}>
            <p>
              Thao tác này sẽ xóa <strong>vĩnh viễn</strong> thông tin giải, nội dung, đoàn, VĐV,
              ảnh, đăng ký, lịch thi, kết quả và cài đặt sân.
              Sân được đặt lại về 2 hiệp, mỗi hiệp 60 giây, nghỉ 30 giây.
            </p>
            <p>Hãy tải dữ liệu trước khi xóa và kiểm tra tệp đã tải thành công. Nếu sao lưu báo lỗi, hãy giữ nguyên giải.</p>
            <DownloadDataButton />
            <p>
              Gõ đúng <strong>{RESET_CONFIRM_PHRASE}</strong> vào ô dưới để mở khóa nút xóa:
            </p>
            <input
              className={styles.confirmInput}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={RESET_CONFIRM_PHRASE}
              aria-label="Gõ cụm từ xác nhận"
              autoFocus
            />
            <button
              type="button"
              className={styles.btnDanger}
              disabled={confirmText !== RESET_CONFIRM_PHRASE || resetting}
              onClick={doReset}
            >
              {resetting ? "Đang xóa..." : "Tôi hiểu — xóa sạch toàn bộ"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

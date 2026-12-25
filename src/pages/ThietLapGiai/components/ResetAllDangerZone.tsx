import { useState } from "react";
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
      <h2 className={styles.dangerTitle}>Vùng nguy hiểm</h2>
      <p className={styles.dangerDesc}>
        Xóa sạch toàn bộ dữ liệu giải hiện tại — thông tin giải, nội dung, đoàn, VĐV, đăng ký,
        kết quả bốc thăm. Không đụng tới tài khoản đăng nhập của cổng đăng ký trưởng đoàn.{" "}
        <strong>Không thể hoàn tác.</strong>
      </p>
      <button
        type="button"
        className={styles.dangerZoneBtn}
        onClick={() => setShowModal(true)}
      >
        Reset toàn bộ dữ liệu
      </button>

      {showModal && (
        <Modal title="Xác nhận xóa sạch dữ liệu" onClose={() => setShowModal(false)}>
          <div className={styles.modalForm}>
            <p>
              Thao tác này sẽ xóa <strong>vĩnh viễn</strong>: thông tin giải, toàn bộ nội
              dung/hạng cân/nhóm tuổi, toàn bộ đoàn và VĐV, toàn bộ đăng ký, toàn bộ kết quả
              bốc thăm và thứ tự thi diễn.
            </p>
            <p>Nên tải dữ liệu về trước. Tệp này nhập lại được sau khi reset để xem lại giải.</p>
            <DownloadDataButton />
            <p>
              Gõ đúng <strong>{RESET_CONFIRM_PHRASE}</strong> vào ô dưới để mở khóa nút xóa:
            </p>
            <input
              className={styles.confirmInput}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={RESET_CONFIRM_PHRASE}
              autoFocus
            />
            <button
              type="button"
              className={styles.dangerZoneBtn}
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

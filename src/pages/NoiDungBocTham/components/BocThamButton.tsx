import { Shuffle, RotateCcw } from "lucide-react";
import { laAdmin } from "../../../lib/api/adminAuth";
import styles from "../NoiDungBocTham.module.scss";

export default function BocThamButton({
  onClick,
  onReset,
  count,
  hasResult,
  itemLabel,
  resetting = false,
  busy,
  started = false,
}: {
  onClick: () => void;
  onReset: () => void;
  count: number;
  hasResult: boolean;
  itemLabel: string;
  resetting?: boolean;
  busy: boolean;
  started?: boolean;
}) {
  // Chỉ Admin mới được bốc thăm — backend cũng đã tự chặn nếu ai đó cố
  // gọi thẳng API, đây chỉ để giao diện không hiện nút vô dụng.
  if (!laAdmin()) return null;
  const disabled = count < 2;
  const handleClick = () => {
    if (
      hasResult &&
      !window.confirm(
        `Đã có kết quả bốc thăm cho ${itemLabel} này rồi. Bốc thăm lại sẽ XOÁ HẾT toàn bộ trận/thứ tự hiện tại và tạo lại từ đầu — không hoàn tác được. Chắc chắn muốn bốc thăm lại?`,
      )
    )
      return;
    onClick();
  };
  return (
    <div className={styles.actions}>
      <button className={styles.btnPrimary} onClick={handleClick} disabled={disabled || busy || started}>
        <Shuffle size={16} /> {hasResult ? "Bốc thăm lại" : "Bốc thăm"}
      </button>
      {hasResult && (
        <button className={styles.btnReset} onClick={onReset} disabled={busy || started}>
          <RotateCcw size={16} />
          {resetting ? "Đang reset..." : "Reset bốc thăm"}
        </button>
      )}
      {started && (
        <span className={styles.hint}>
          Nội dung đang hoặc đã thi đấu, không thể bốc thăm lại
        </span>
      )}
      {disabled && (
        <span className={styles.hint}>Cần tối thiểu 2 {itemLabel} để bốc thăm</span>
      )}
    </div>
  );
}

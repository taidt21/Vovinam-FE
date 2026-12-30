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
  saving,
  busy,
  started = false,
  loiSoNguoi = "",
}: {
  onClick: () => void;
  onReset: () => void;
  count: number;
  hasResult: boolean;
  itemLabel: string;
  resetting?: boolean;
  saving: boolean;
  busy: boolean;
  started?: boolean;
  loiSoNguoi?: string;
}) {
  // Chỉ Admin mới được bốc thăm — backend cũng đã tự chặn nếu ai đó cố
  // gọi thẳng API, đây chỉ để giao diện không hiện nút vô dụng.
  if (!laAdmin()) return null;
  const disabled = count < 2 || loiSoNguoi !== "";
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
      <div>
        {hasResult && (
          <button
            type="button"
            className={styles.btnDanger}
            onClick={onReset}
            disabled={busy || started}
          >
            <RotateCcw size={16} />
            {resetting ? "Đang reset..." : "Reset bốc thăm"}
          </button>
        )}
        <button
          type="button"
          className={hasResult ? styles.btnGhost : styles.btnPrimary}
          onClick={handleClick}
          disabled={disabled || busy || started}
        >
          <Shuffle size={16} />
          {saving ? "Đang bốc thăm..." : hasResult ? "Bốc thăm lại" : "Bốc thăm"}
        </button>
      </div>
      {started && <p>Nội dung đang hoặc đã thi đấu, không thể bốc thăm lại</p>}
      {!started && loiSoNguoi && <p>{loiSoNguoi}</p>}
      {count < 2 && <p>Cần tối thiểu 2 {itemLabel} để bốc thăm</p>}
    </div>
  );
}

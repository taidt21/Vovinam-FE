import { ExternalLink } from "lucide-react";
import styles from "../ThietLapGiai.module.scss";

export default function RefereeCardSection() {
  return (
    <section className={`${styles.card} ${styles.dataCard}`}>
      <div>
        <h2 className={styles.cardTitle}>Trọng tài</h2>
        <p className={styles.hint}>
          Thêm, sửa, xóa trọng tài và in thẻ ở trang riêng. Việc gán trọng tài vào sân làm ở tab
          "Trọng tài" bên Bàn thư ký.
        </p>
      </div>
      <button
        type="button"
        className={styles.btnGhost}
        onClick={() => window.open("/dashboard/in-the-trong-tai", "_blank")}
      >
        <ExternalLink size={16} /> Quản lý & in thẻ trọng tài
      </button>
    </section>
  );
}

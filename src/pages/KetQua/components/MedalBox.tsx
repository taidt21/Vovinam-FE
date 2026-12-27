import styles from "../KetQua.module.scss";

const HUY_CHUONG = { 1: "HCV", 2: "HCB", 3: "HCĐ" };

export default function MedalBox({
  items,
}: {
  items: { hang: 1 | 2 | 3; ten: string; doan: string; diem?: number }[];
}) {
  return (
    <section className={styles.block}>
      <h3 className={styles.blockTitle}>Huy chương</h3>
      <ul className={styles.resultList}>
        {items.map((it, i) => (
          <li key={i}>
            <span className={styles.rank} data-rank={it.hang} aria-hidden="true">
              {it.hang}
            </span>
            <div className={styles.person}>
              <strong>{it.ten}</strong>
              <small>{it.doan}</small>
            </div>
            <div className={styles.score}>
              <strong>{HUY_CHUONG[it.hang]}</strong>
              {it.diem !== undefined && <small>{it.diem.toFixed(2)} điểm</small>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

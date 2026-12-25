/** @format */

import styles from "./DieuHanhDoiKhang.module.scss";

// Tên gọi trong tiếng Việt là chữ cuối của họ tên.
const tenGoi = (hoTen?: string) => hoTen?.trim().split(/\s+/).at(-1) ?? "Trống";

// Năm ô theo vị trí giám định. Ô sáng hiện mức điểm vừa bấm, ô tắt hiện số vị trí.
export default function JudgeLights({
  presses,
  judges,
}: {
  presses: (number | undefined)[];
  judges: (string | undefined)[];
}) {
  return (
    <div className={styles.judgeLights} role="group" aria-label="Đèn giám định">
      {[0, 1, 2, 3, 4].map((i) => {
        const diem = presses[i];
        return (
          <div
            key={i}
            title={`Giám định ${i + 1}: ${judges[i] ?? "chưa xếp người"}`}
            className={[
              styles.judgeLight,
              diem === 1 ? styles.judgeLight1 : diem === 2 ? styles.judgeLight2 : "",
              judges[i] ? "" : styles.judgeLightEmpty,
            ]
              .filter(Boolean)
              .join(" ")}>
            <strong>{diem ? `+${diem}` : i + 1}</strong>
            <span>{tenGoi(judges[i])}</span>
          </div>
        );
      })}
    </div>
  );
}

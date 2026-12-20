import { toPositionedPresses } from "../../../lib/realtime/usePressedLights";
import styles from "../ManHinhCongKhai.module.scss";

export default function JudgePanel({
  side,
  presses,
  judgePositions,
}: {
  side: "do" | "xanh";
  presses: readonly { id: string; diem: number }[];
  judgePositions: Record<string, number>;
}) {
  const isRed = side === "do";
  const fiveJudges = toPositionedPresses(presses, judgePositions);

  return (
    <aside
      className={`${styles.judgePanel} ${
        isRed ? styles.judgePanelRed : styles.judgePanelBlue
      }`}
    >
      <div className={styles.judgeTitle}>GIÁM ĐỊNH</div>
      <div className={styles.judgeHead}>
        <span />
        <span>{isRed ? "+2" : "+1"}</span>
        <span>{isRed ? "+1" : "+2"}</span>
      </div>
      <div className={styles.judgeGrid}>
        {fiveJudges.map((score, index) => {
          // Mỗi lần bấm chỉ sáng đúng MỘT cột:
          // +1 = cột phía trong; +2 = cột phía ngoài.
          // Đỏ nằm bên trái nên ngoài=trái; Xanh nằm bên phải nên ngoài=phải.
          const leftIsOuter = isRed;
          const firstLightOn = score === (leftIsOuter ? 2 : 1);
          const secondLightOn = score === (leftIsOuter ? 1 : 2);

          return (
            <div className={styles.judgeRow} key={index}>
              <strong className={styles.judgeIndex}>{index + 1}</strong>
              <span
                className={`${styles.judgeLight} ${firstLightOn ? styles.judgeLightOn : ""}`}
              />
              <span
                className={`${styles.judgeLight} ${secondLightOn ? styles.judgeLightOn : ""}`}
              />
            </div>
          );
        })}
      </div>
    </aside>
  );
}

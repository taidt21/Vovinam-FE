import { useLayoutEffect, useRef } from "react";
import styles from "../ManHinhCongKhai.module.scss";

function AutoFitTournamentTitle({ text }: { text: string }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const fit = () => {
      // Cho phép title tự xuống tối đa 3 dòng.
      // Chỉ thu nhỏ font khi nội dung vẫn vượt quá 3 dòng hoặc vượt bề ngang.
      const maxFontSize = Math.min(52, window.innerWidth * 0.03, window.innerHeight * 0.052);
      const minFontSize = 18;

      let low = minFontSize;
      let high = Math.max(minFontSize, maxFontSize);
      let best = minFontSize;

      for (let i = 0; i < 12; i += 1) {
        const mid = (low + high) / 2;
        element.style.fontSize = `${mid}px`;

        const computed = window.getComputedStyle(element);
        const lineHeight = Number.parseFloat(computed.lineHeight);
        const maxHeight = lineHeight * 3 + 2;

        const fitsWidth = element.scrollWidth <= element.clientWidth + 1;
        const fitsThreeLines = element.scrollHeight <= maxHeight;

        if (fitsWidth && fitsThreeLines) {
          best = mid;
          low = mid;
        } else {
          high = mid;
        }
      }

      element.style.fontSize = `${Math.floor(best)}px`;
    };

    fit();
    window.addEventListener("resize", fit);

    document.fonts?.ready.then(fit).catch(() => {});

    return () => window.removeEventListener("resize", fit);
  }, [text]);

  return (
    <h1 ref={ref} className={styles.tournamentTitle} title={text}>
      {text}
    </h1>
  );
}

export default function PublicTopHeader({
  tournamentName,
  courtName,
  matchNumber,
  roundLabel,
  timeLabel,
  statusLabel,
}: {
  tournamentName: string;
  courtName: string;
  matchNumber: number | null;
  roundLabel: string;
  timeLabel: string;
  statusLabel: string | null;
}) {
  return (
    <header className={styles.publicHeader}>
      <AutoFitTournamentTitle text={tournamentName} />

      <div className={styles.courtMeta}>
        <strong>{courtName}</strong>
        <span>Trận số : {matchNumber ?? "—"}</span>
      </div>

      <div className={styles.timerCard}>
        <span className={styles.timerRound}>{roundLabel}</span>
        <strong className={styles.timerValue}>{timeLabel}</strong>
      </div>

      {statusLabel && <span className={styles.statusPill}>{statusLabel}</span>}
    </header>
  );
}

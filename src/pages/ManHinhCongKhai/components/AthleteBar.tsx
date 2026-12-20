import AthleteAvatar from "../../../components/AthleteAvatar/AthleteAvatar";
import styles from "../ManHinhCongKhai.module.scss";

function responsiveAthleteAvatarSize(): number {
  if (typeof window === "undefined") return 96;

  return Math.round(
    Math.max(74, Math.min(148, window.innerWidth * 0.07, window.innerHeight * 0.125)),
  );
}

export default function AthleteBar({
  side,
  name,
  unit,
  photoUrl,
  fallbackUrl,
}: {
  side: "do" | "xanh";
  name: string;
  unit: string;
  photoUrl: string | null | undefined;
  fallbackUrl?: string;
}) {
  const avatar = (
    <div className={styles.athleteAvatarWrap}>
      <AthleteAvatar
        name={name}
        photoUrl={photoUrl}
        fallbackUrl={fallbackUrl}
        size={responsiveAthleteAvatarSize()}
      />
    </div>
  );

  const info = (
    <div className={styles.athleteInfo}>
      <div className={styles.athleteName}>{name}</div>
      <div className={styles.athleteUnit}>{unit}</div>
    </div>
  );

  return (
    <footer
      className={`${styles.athleteBar} ${
        side === "do" ? styles.athleteBarRed : styles.athleteBarBlue
      }`}
    >
      {side === "do" ? (
        <>
          {avatar}
          {info}
        </>
      ) : (
        <>
          {info}
          {avatar}
        </>
      )}
    </footer>
  );
}

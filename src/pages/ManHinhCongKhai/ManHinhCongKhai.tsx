import { Link, useSearchParams } from "react-router";
import { useCourts } from "../../lib/utils/useCourts";
import type { CourtBasic } from "../../lib/utils/courts";
import CourtScreen from "./CourtScreen";
import styles from "./ManHinhCongKhai.module.scss";
import logo from "../../assets/logo-main.svg";

export default function ManHinhCongKhai() {
  const { courts, loadingCourts } = useCourts();
  const [searchParams] = useSearchParams();

  if (loadingCourts) {
    return <div className={styles.screen} />;
  }

  const court = courts.find((c) => c.id === searchParams.get("san"));
  if (!court) return <CourtChooser courts={courts} />;

  return (
    <CourtScreen
      key={court.id}
      court={court}
      autoFullscreen={searchParams.get("autoFullscreen") === "1"}
      matchNumberFallback={searchParams.get("tran") ?? searchParams.get("soTran")}
    />
  );
}

function CourtChooser({ courts }: { courts: CourtBasic[] }) {
  return (
    <div className={styles.screen}>
      <div className={styles.chooser}>
        <img className={styles.chooserLogo} src={logo} alt="VECTOR SPORT" />
        <p className={styles.chooserHint}>Màn hình này chiếu cho sân nào?</p>
        <div className={styles.chooserGrid}>
          {courts.map((c) => (
            <Link
              key={c.id}
              className={styles.chooserCard}
              to={`/man-hinh-cong-khai?san=${c.id}`}
            >
              {c.ten}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

import type { LiveQuyenState } from "../../../../types/liveQuyen";
import AthleteAvatar from "../../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../../lib/utils/portrait";
import styles from "../../BanThuKy.module.scss";

// VĐV hoặc đội đang thi. Đội 10 đến 15 người vẫn thấy đủ tên cùng lúc.
export default function QuyenPerformer({ live }: { live: LiveQuyenState }) {
  const thanhVien = live.thanhVien ?? [];
  return (
    <section className={styles.quyenPerformer} aria-label="Đang thi">
      <div className={styles.performerHead}>
        {!live.teamId && (
          <AthleteAvatar
            name={live.performerLabel}
            photoUrl={live.photoUrl}
            fallbackUrl={defaultPortrait(
              live.gioiTinh,
              live.athleteId ? `/api/portraits/athletes/${live.athleteId}` : undefined,
            )}
            size={64}
          />
        )}
        <div>
          <h2>{live.performerLabel}</h2>
          <span>{live.teamId ? `${thanhVien.length} VĐV` : live.performerSub}</span>
        </div>
      </div>

      {live.teamId && (
        <ol className={styles.roster}>
          {thanhVien.map((tv, i) => (
            <li key={`${tv.hoTen}-${i}`}>
              <AthleteAvatar
                name={tv.hoTen}
                photoUrl={tv.anhDaiDien}
                fallbackUrl={defaultPortrait(
                  tv.gioiTinh,
                  `/api/portraits/teams/${live.teamId}/member?name=${encodeURIComponent(tv.hoTen)}`,
                )}
                size={34}
              />
              <span>{tv.hoTen}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

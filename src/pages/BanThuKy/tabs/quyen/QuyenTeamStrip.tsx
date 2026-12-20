/** @format */

import type { LiveQuyenState } from "../../../../types/liveQuyen";
import AthleteAvatar from "../../../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../../../lib/utils/portrait";
import styles from "../../BanThuKy.module.scss";

export default function QuyenTeamStrip({ live }: { live: LiveQuyenState }) {
  const thanhVienDongDoi = live.thanhVien ?? [];
  const soThanhVien = thanhVienDongDoi.length;
  const soCotThanhVien =
    soThanhVien <= 5 ? Math.max(soThanhVien, 1) : soThanhVien <= 10 ? 5 : 8;

  return (
    <section className={styles.quyenTeamStrip}>
      <div className={styles.quyenTeamStripHeader}>
        <div className={styles.quyenTeamIdentity}>
          <span className={styles.panelEyebrow}>Đang điều hành</span>
          <div className={styles.quyenTeamTitleRow}>
            <h3 className={styles.quyenTeamName}>{live.performerLabel}</h3>
            <span className={styles.quyenTeamMeta}>Danh sách thành viên thi đấu</span>
          </div>
        </div>
        <div className={styles.quyenTeamCount}>
          <strong>{soThanhVien} VĐV</strong>
          <span>Thành viên đội</span>
        </div>
      </div>

      <div
        className={styles.quyenTeamRoster}
        style={
          {
            "--quyen-team-cols": soCotThanhVien,
          } as React.CSSProperties
        }
      >
        {thanhVienDongDoi.map((tv, i) => (
          <div key={`${tv.hoTen}-${i}`} className={styles.quyenTeamMember} title={tv.hoTen}>
            <div className={styles.quyenTeamMemberAvatar}>
              <AthleteAvatar
                name={tv.hoTen}
                photoUrl={tv.anhDaiDien}
                fallbackUrl={defaultPortrait(
                  tv.gioiTinh,
                  live.teamId
                    ? `/api/portraits/teams/${live.teamId}/member?name=${encodeURIComponent(tv.hoTen)}`
                    : undefined,
                )}
                size={38}
              />
              <span className={styles.quyenTeamMemberNo}>{i + 1}</span>
            </div>
            <span className={styles.quyenTeamMemberName}>{tv.hoTen}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

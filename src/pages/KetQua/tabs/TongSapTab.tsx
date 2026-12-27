import { useMemo, useState } from "react";
import type { MedalTally } from "../../../lib/domain/medals";
import styles from "../KetQua.module.scss";

type SortMode = "hcv" | "diem";

export default function TongSapTab({
  tally,
  teamName,
  heSo,
}: {
  tally: MedalTally[];
  teamName: (id: string) => string;
  heSo: { vang: number; bac: number; dong: number };
}) {
  const [sortMode, setSortMode] = useState<SortMode>("hcv");
  const theoHcv = sortMode === "hcv";

  const sorted = useMemo(() => {
    const list = [...tally];
    if (sortMode === "diem") {
      return list.sort(
        (a, b) => b.diem - a.diem || b.vang - a.vang || b.bac - a.bac || b.dong - a.dong,
      );
    }
    return list.sort((a, b) => b.vang - a.vang || b.bac - a.bac || b.dong - a.dong);
  }, [tally, sortMode]);

  const cotVang = theoHcv ? `${styles.num} ${styles.sorted}` : styles.num;
  const cotDiem = theoHcv ? styles.num : `${styles.num} ${styles.sorted}`;

  return (
    <section className={styles.tally}>
      <div className={styles.tallyHead}>
        <div>
          <h2 className={styles.tallyTitle}>Tổng sắp huy chương</h2>
          <p className={styles.hint}>
            {theoHcv
              ? "Xếp theo số HCV, bằng nhau thì xét HCB rồi HCĐ."
              : `Điểm = HCV × ${heSo.vang} + HCB × ${heSo.bac} + HCĐ × ${heSo.dong} (đổi hệ số ở Thiết lập giải). Bằng điểm thì xét HCV, HCB, HCĐ.`}
          </p>
        </div>
        <div className={styles.sortToggle} role="group" aria-label="Cách xếp hạng">
          <button type="button" aria-pressed={theoHcv} onClick={() => setSortMode("hcv")}>
            Theo số HCV
          </button>
          <button type="button" aria-pressed={!theoHcv} onClick={() => setSortMode("diem")}>
            Theo điểm
          </button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className={styles.emptyState}>
          <strong>Chưa có huy chương nào</strong>
          Bảng tổng sắp hiện ra khi có nội dung thi xong.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.tallyTable}>
            <thead>
              <tr>
                <th>Hạng</th>
                <th>Đoàn</th>
                <th className={cotVang}>HCV</th>
                <th className={styles.num}>HCB</th>
                <th className={styles.num}>HCĐ</th>
                <th className={styles.num}>Tổng</th>
                <th className={cotDiem}>Điểm</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((t, i) => (
                <tr key={t.teamId}>
                  <td>
                    <span className={styles.rank} data-rank={i + 1}>
                      {i + 1}
                    </span>
                  </td>
                  <td>{teamName(t.teamId)}</td>
                  <td className={cotVang}>{t.vang}</td>
                  <td className={styles.num}>{t.bac}</td>
                  <td className={styles.num}>{t.dong}</td>
                  <td className={styles.num}>{t.vang + t.bac + t.dong}</td>
                  <td className={cotDiem}>{t.diem}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

import type { Athlete, Squad } from "../../../types";
import styles from "../NoiDungBocTham.module.scss";
import { teamName } from "../../../lib/domain/performanceOrders";

// Bảng STT/HỌ VÀ TÊN/ĐƠN VỊ — khớp đúng kiểu trình bày ở trang xuất
// in-lich-thi-dau-quyen (đội dùng rowSpan gộp nhiều VĐV dưới 1 số thứ tự
// và 1 ô đơn vị chung), dùng lại cho cả "Danh sách đăng ký" lẫn "Thứ tự
// thi diễn" ở đây — 2 chỗ, mỗi chỗ 2 kiểu (cá nhân/đội), tránh viết lặp
// 4 lần.
export default function PeopleTable({
  isTeam,
  individuals,
  squads,
  squadMembers,
  squadTeamOf,
  teams,
}: {
  isTeam: boolean;
  individuals: Athlete[];
  squads: Squad[];
  squadMembers: (s: Squad) => Athlete[];
  squadTeamOf: (s: Squad) => string;
  teams: { id: string; ten: string }[];
}) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.peopleTable}>
        <thead>
          <tr>
            <th className={styles.colOrder}>STT</th>
            <th className={styles.colName}>HỌ VÀ TÊN</th>
            <th className={styles.colTeam}>ĐƠN VỊ</th>
          </tr>
        </thead>
        <tbody>
          {!isTeam
            ? individuals.map((a, index) => (
                <tr key={a.id}>
                  <td className={styles.orderCell}>{index + 1}</td>
                  <td className={styles.nameCell}>{a.hoTen}</td>
                  <td className={styles.teamCell}>{teamName(a.teamId, teams)}</td>
                </tr>
              ))
            : squads.flatMap((s, squadIndex) => {
                const members = squadMembers(s);
                const rows = members.length > 0 ? members : [null];
                return rows.map((member, memberIndex) => (
                  <tr key={`${s.id}-${member?.id ?? memberIndex}`}>
                    {memberIndex === 0 && (
                      <td
                        className={`${styles.orderCell} ${styles.groupOrderCell}`}
                        rowSpan={rows.length}
                      >
                        {squadIndex + 1}
                      </td>
                    )}
                    <td className={styles.nameCell}>{member?.hoTen ?? "—"}</td>
                    {memberIndex === 0 && (
                      <td
                        className={`${styles.teamCell} ${styles.mergedTeamCell}`}
                        rowSpan={rows.length}
                      >
                        {squadTeamOf(s)}
                      </td>
                    )}
                  </tr>
                ));
              })}
        </tbody>
      </table>
    </div>
  );
}

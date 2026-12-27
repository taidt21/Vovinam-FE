import type { Athlete, Squad } from "../../../types";
import styles from "../NoiDungBocTham.module.scss";
import { teamName } from "../../../lib/domain/performanceOrders";

// Dùng cho cả danh sách đăng ký lẫn thứ tự thi diễn. Nội dung đội gộp các VĐV
// cùng đội dưới một số thứ tự và một ô đơn vị.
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
      <table className={`${styles.peopleTable} ${isTeam ? styles.squadTable : ""}`}>
        <thead>
          <tr>
            <th className={styles.orderCell}>STT</th>
            <th>Họ và tên</th>
            <th>Đơn vị</th>
          </tr>
        </thead>
        <tbody>
          {!isTeam
            ? individuals.map((a, index) => (
                <tr key={a.id}>
                  <td className={styles.orderCell}>{index + 1}</td>
                  <td>{a.hoTen}</td>
                  <td>{teamName(a.teamId, teams)}</td>
                </tr>
              ))
            : squads.flatMap((s, squadIndex) => {
                const members = squadMembers(s);
                const rows = members.length > 0 ? members : [null];
                return rows.map((member, memberIndex) => (
                  <tr
                    key={`${s.id}-${member?.id ?? memberIndex}`}
                    className={memberIndex === 0 ? styles.squadStart : undefined}
                  >
                    {memberIndex === 0 && (
                      <td className={styles.orderCell} rowSpan={rows.length}>
                        {squadIndex + 1}
                      </td>
                    )}
                    <td>{member?.hoTen ?? "—"}</td>
                    {memberIndex === 0 && (
                      <td rowSpan={rows.length}>{squadTeamOf(s)}</td>
                    )}
                  </tr>
                ));
              })}
        </tbody>
      </table>
    </div>
  );
}

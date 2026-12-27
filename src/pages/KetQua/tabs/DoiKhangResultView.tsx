import type { Athlete, CompetitionEvent, Match } from "../../../types";
import type { DoiKhangMedals } from "../../../lib/domain/medals";
import BracketView from "../../../components/BracketView/BracketView";
import MedalBox from "../components/MedalBox";
import ResultHead from "../components/ResultHead";
import type { TienDo } from "../types";
import styles from "../KetQua.module.scss";

export default function DoiKhangResultView({
  event,
  tienDo,
  matches,
  medals,
  athletes,
  teams,
  soByMatchId,
  athleteTeamName,
  athleteName,
}: {
  event: CompetitionEvent;
  tienDo: TienDo;
  matches: Match[];
  medals: DoiKhangMedals | undefined;
  athletes: Athlete[];
  teams: { id: string; ten: string }[];
  soByMatchId: Map<string, number>;
  athleteTeamName: (id: string | null) => string;
  athleteName: (id: string | null) => string;
}) {
  const huyChuong = (hang: 1 | 2 | 3, id: string) => ({
    hang,
    ten: athleteName(id),
    doan: athleteTeamName(id),
  });

  return (
    <>
      <ResultHead event={event} tienDo={tienDo} donVi="trận" />

      {medals && (
        <MedalBox
          items={[
            huyChuong(1, medals.vang),
            huyChuong(2, medals.bac),
            ...medals.dong.map((id) => huyChuong(3, id)),
          ]}
        />
      )}

      <section className={styles.block}>
        <h3 className={styles.blockTitle}>Sơ đồ thi đấu</h3>
        <BracketView
          matches={matches}
          athletes={athletes}
          teams={teams}
          soByMatchId={soByMatchId}
        />
      </section>
    </>
  );
}

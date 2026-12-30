import { CheckCircle2, ChevronDown } from "lucide-react";
import BracketView from "../../../components/BracketView/BracketView";
import { soNguoiLabel } from "../../../lib/utils/eventLabels";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import styles from "../NoiDungBocTham.module.scss";
import type { Draw } from "../useDraw";
import BocThamButton from "./BocThamButton";
import PeopleTable from "./PeopleTable";

// Nội dung đang chọn: nút bốc thăm, kết quả, rồi danh sách đăng ký.
export default function EventDetail({ draw }: { draw: Draw }) {
  const {
    selected,
    teams,
    athletesOfSelected,
    squadsOfSelected,
    squadMembers,
    squadTeamOf,
    bracket,
    order,
    squadOrder,
    isTeamEvent,
    soByMatchId,
    savingDraw,
    resettingEventId,
  } = draw;
  if (!selected) return null;

  const doiKhang = selected.loai === "doi_khang";
  const hasResult = !!(doiKhang ? bracket : isTeamEvent ? squadOrder : order);
  const count = isTeamEvent ? squadsOfSelected.length : athletesOfSelected.length;
  const donVi = isTeamEvent ? "đội" : "VĐV";
  const { soNguoiToiThieu, soNguoiToiDa } = selected;
  // Máy chủ cũng chặn. Ở đây chỉ rõ đội nào để sửa.
  const doiSaiSoNguoi = !isTeamEvent ? [] : squadsOfSelected.filter(({ athleteIds: { length } }) =>
    (soNguoiToiThieu && length < soNguoiToiThieu) || (soNguoiToiDa && length > soNguoiToiDa));
  const tableProps = { isTeam: isTeamEvent, squadMembers, squadTeamOf, teams };

  return (
    <>
      <div className={styles.detailHead}>
        <div>
          <h2 className={styles.detailTitle}>{selected.tenDayDu}</h2>
          <div className={styles.badges}>
            <span className={styles.badge}>{formatEventNhomTuoi(selected.nhomTuoi)}</span>
            <span className={styles.badge}>
              {count} {donVi} đăng ký
            </span>
            {hasResult ? (
              <span className={styles.badgeDone}>
                <CheckCircle2 size={14} aria-hidden="true" /> Đã bốc thăm
              </span>
            ) : (
              <span className={styles.badgeWait}>Chưa bốc thăm</span>
            )}
          </div>
        </div>
        <BocThamButton
          onClick={
            doiKhang
              ? draw.handleBocTham
              : isTeamEvent
                ? draw.handleBocThamSquads
                : draw.handleBocThamQuyen
          }
          onReset={draw.handleResetBocTham}
          count={count}
          hasResult={hasResult}
          itemLabel={isTeamEvent ? "đội" : "VĐV đăng ký"}
          saving={savingDraw}
          busy={savingDraw || resettingEventId !== null}
          resetting={resettingEventId === selected.id}
          started={selected.daThi}
          loiSoNguoi={
            doiSaiSoNguoi.length > 0
              ? `Chưa bốc thăm được: mỗi đội cần ${soNguoiLabel(selected)}, nhưng ${doiSaiSoNguoi
                  .map((s) => `${squadTeamOf(s)} có ${s.athleteIds.length} người`)
                  .join(", ")}.`
              : ""
          }
        />
      </div>

      {hasResult && (
        <section className={styles.block}>
          <h3 className={styles.blockTitle}>
            {doiKhang ? "Sơ đồ thi đấu" : "Thứ tự thi diễn"}
          </h3>
          {doiKhang ? (
            <BracketView
              matches={bracket ?? []}
              athletes={athletesOfSelected}
              teams={teams}
              soByMatchId={soByMatchId}
            />
          ) : (
            <PeopleTable {...tableProps} individuals={order ?? []} squads={squadOrder ?? []} />
          )}
        </section>
      )}

      {/* Đã có kết quả thì thu gọn danh sách đăng ký, bấm để mở lại. */}
      <details
        key={`${selected.id}-${hasResult}`}
        open={!hasResult}
        className={styles.registered}
      >
        <summary>
          <span className={styles.blockTitle}>
            {isTeamEvent ? "Danh sách đội đăng ký" : "Danh sách đăng ký"} ({count})
          </span>
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        {count > 0 ? (
          <PeopleTable
            {...tableProps}
            individuals={athletesOfSelected}
            squads={squadsOfSelected}
          />
        ) : (
          <p className={styles.emptyState}>Chưa có {donVi} đăng ký nội dung này</p>
        )}
      </details>
    </>
  );
}

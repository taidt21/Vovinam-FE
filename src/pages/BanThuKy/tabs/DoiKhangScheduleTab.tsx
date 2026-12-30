/** @format */

import { useEffect, useMemo, useState } from "react";
import { Pencil, RotateCcw, Search, Eye } from "lucide-react";
import type {
  CompetitionEvent,
  LiveMatchState,
  LyDoKetThuc,
  Match,
} from "../../../types";
import type { CourtBasic } from "../../../lib/utils/courts";
import { winnerLabel, type NumberedMatch } from "../../../lib/domain/bracket";
import {
  getMatchSnapshot,
  subscribeMatchState,
} from "../../../lib/realtime/liveMatchStore";
import Modal from "../../../components/Modal/Modal";
import { LY_DO_OPTIONS, nhanLyDo } from "../helpers";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import { khopTuKhoa } from "../../../lib/utils/text";
import styles from "../BanThuKy.module.scss";
import nut from "./doiKhang/DieuHanhDoiKhang.module.scss";

import { nhanVong, scheduleStatus, type ScheduleFilter } from "./doiKhang/scheduleStatus";

const FILTERS: { value: ScheduleFilter; label: string }[] = [
  { value: "tat_ca", label: "Tất cả" },
  { value: "san_sang", label: "Sẵn sàng" },
  { value: "dang_thi", label: "Đang thi" },
  { value: "da_xong", label: "Đã xong" },
  { value: "cho_xac_dinh", label: "Chờ VĐV" },
];

export default function DoiKhangScheduleTab({
  numbered,
  eventOf,
  athleteName,
  athleteTeam,
  currentCourtId,
  courts,
  onStart,
  onQuickFinish,
  onEditResult,
  onReplay,
  onReviewMatch,
}: {
  numbered: NumberedMatch[];
  eventOf: (id: string) => CompetitionEvent | undefined;
  athleteName: (id: string | null) => string | null;
  athleteTeam: (id: string | null) => string;
  currentCourtId: string;
  courts: CourtBasic[];
  onStart: (eventId: string, matchId: string) => void;
  onQuickFinish: (
    eventId: string,
    matchId: string,
    side: "do" | "xanh" | null,
    lyDo: LyDoKetThuc,
  ) => void;
  onEditResult: (
    match: Match,
    eventId: string,
    lyDo: LyDoKetThuc,
    side: "do" | "xanh" | null,
  ) => void;
  onReplay: (match: Match, eventId: string) => void;
  onReviewMatch: (item: NumberedMatch) => void;
}) {
  const courtName = courts.find((c) => c.id === currentCourtId)?.ten ?? "";
  const [editingItem, setEditingItem] = useState<NumberedMatch | null>(null);
  const [editLyDo, setEditLyDo] = useState<LyDoKetThuc>("thang_diem");
  // "Kết quả nhanh" (đấu ở lịch, chưa qua chấm điểm) — TRƯỚC ĐÂY bấm
  // "Đỏ/Xanh thắng" là CHỐT LUÔN, lý do bị hardcode cứng "thang_diem"
  // (thắng điểm) — SAI bản chất trong đa số trường hợp thật sự dùng nút
  // này (bốc thăm, bỏ cuộc, cân hạng cân... không hề có chấm điểm nào
  // cả). Giờ bấm chỉ MỞ modal xác nhận, bắt buộc chọn đúng lý do trước
  // khi thật sự chốt kết quả — không còn giá trị mặc định nào được chọn
  // sẵn (quickLyDo rỗng lúc mở), nút "Xác nhận" bị khoá tới khi chọn.
  const [quickFinishItem, setQuickFinishItem] = useState<NumberedMatch | null>(
    null,
  );
  const [quickFinishSide, setQuickFinishSide] = useState<"do" | "xanh" | null>("do");
  const [quickLyDo, setQuickLyDo] = useState<LyDoKetThuc | "">("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ScheduleFilter>("tat_ca");

  const openEdit = (item: NumberedMatch) => {
    const lyDo = item.match.lyDoKetThuc;
    setEditLyDo(LY_DO_OPTIONS.find((o) => o.value === lyDo)?.value ?? "thang_diem");
    setEditingItem(item);
  };

  const [liveStatesByCourtId, setLiveStatesByCourtId] = useState<
    Record<string, LiveMatchState | null>
  >({});

  useEffect(() => {
    setLiveStatesByCourtId(
      Object.fromEntries(courts.map((c) => [c.id, getMatchSnapshot(c.id)])),
    );
    const unsubs = courts.map((c) =>
      subscribeMatchState(c.id, (state) =>
        setLiveStatesByCourtId((prev) => ({ ...prev, [c.id]: state })),
      ),
    );
    return () => unsubs.forEach((unsub) => unsub());
  }, [courts]);

  const { rowStatus, trueCourtBusy, courtHasPendingStart } = useMemo(
    () => scheduleStatus(liveStatesByCourtId, currentCourtId),
    [liveStatesByCourtId, currentCourtId],
  );

  const counts = useMemo(() => {
    const result = {
      san_sang: 0,
      dang_thi: 0,
      da_xong: 0,
      cho_xac_dinh: 0,
    };
    numbered.forEach((item) => {
      result[rowStatus(item)] += 1;
    });
    return result;
  }, [numbered, rowStatus]);

  const filtered = useMemo(() => {
    return numbered.filter((item) => {
      if (filter !== "tat_ca" && rowStatus(item) !== filter) return false;
      const event = eventOf(item.event.id);
      const searchable = [
        `#${item.so}`,
        event?.tenDayDu ?? item.event.tenDayDu,
        formatEventNhomTuoi(event?.nhomTuoi ?? item.event.nhomTuoi),
        nhanVong(item.match.vong),
        athleteName(item.match.athleteRedId) ?? "",
        athleteName(item.match.athleteBlueId) ?? "",
      ]
        .join(" ");
      return khopTuKhoa(searchable, query);
    });
  }, [numbered, query, filter, eventOf, athleteName, rowStatus]);

  // Chỉ trận kế tiếp có nút đỏ, các trận sau dùng nút viền cho dễ nhìn.
  const nextId = numbered.find((item) => rowStatus(item) === "san_sang")?.match.id;
  const openQuickFinish = (item: NumberedMatch, side: "do" | "xanh" | null) => {
    setQuickFinishItem(item);
    setQuickFinishSide(side);
    setQuickLyDo(side ? "" : "hai_ben_bi_loai");
  };
  // Ô chưa có người: còn chờ trận trước, hay trống hẳn vì trận trước không có người thắng.
  const tenO = (item: NumberedMatch, side: "do" | "xanh") => {
    const name = athleteName(side === "do" ? item.match.athleteRedId : item.match.athleteBlueId);
    if (name) return name;
    const cungNoiDung = numbered.filter((x) => x.event.id === item.event.id).map((x) => x.match);
    const nhan = winnerLabel(cungNoiDung, new Map(), item.match.id, side);
    return nhan === "Chưa xác định" ? "Chờ xác định" : nhan;
  };

  return (
    <section className={styles.schedule} aria-label="Lịch thi đấu đối kháng">
      {trueCourtBusy && (
        <p className={styles.busyBanner} role="status">
          <strong>{courtName} đang có trận.</strong> Kết thúc trận hiện tại trước khi mở
          trận khác.
        </p>
      )}

      <div className={styles.scheduleToolbar}>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm số trận, nội dung hoặc VĐV..."
            aria-label="Tìm trận đối kháng"
          />
        </label>
        <div className={styles.scheduleFilters}>
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}>
              {item.label}
              <span>{item.value === "tat_ca" ? numbered.length : counts[item.value]}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        {filtered.map((item) => {
          const { event, match, so } = item;
          const currentEvent = eventOf(event.id) ?? event;
          const readyToPlay = !!match.athleteRedId && !!match.athleteBlueId;
          const daXong = match.trangThai === "da_hoan_thanh";
          const live = match.courtId ? liveStatesByCourtId[match.courtId] : null;
          const dangThiThat =
            live?.trangThai === "dang_thi" || live?.trangThai === "nghi_giua_hiep";
          // Vòng trước không có người thắng nên trận này tự xong, không có gì để xem lại hay sửa.
          const tuXong = match.lyDoKetThuc === "khong_co_doi_thu";

          return (
            <div
              key={match.id}
              className={`${styles.scheduleRow} ${
                rowStatus(item) === "dang_thi" ? styles.scheduleRowLive : ""
              }`}>
              <div className={styles.matchNumberBlock}>
                <strong>#{so}</strong>
                <span>{nhanVong(match.vong)}</span>
              </div>

              <div className={styles.listInfo}>
                <div className={styles.eventMetaLine}>
                  {currentEvent.tenDayDu}
                  <span> · {formatEventNhomTuoi(currentEvent.nhomTuoi)}</span>
                </div>

                <div className={styles.competitorPair}>
                  {(["do", "xanh"] as const).map((side) => {
                    const id = side === "do" ? match.athleteRedId : match.athleteBlueId;
                    const thua = daXong && !!id && id !== match.nguoiThangId;
                    return (
                      <div
                        key={side}
                        className={side === "do" ? styles.competitorRed : styles.competitorBlue}>
                        <strong
                          className={
                            thua
                              ? styles.loserName
                              : id
                                ? undefined
                                : styles.competitorUnknown
                          }
                          aria-label={`${side === "do" ? "Đỏ" : "Xanh"}: ${tenO(item, side)}${thua ? " (thua)" : ""}`}>
                          {tenO(item, side)}
                        </strong>
                        {athleteTeam(id) && <span>{athleteTeam(id)}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className={styles.scheduleActionArea}>
                {daXong ? (
                  <>
                    <span className={styles.resultTag}>
                      {match.nguoiThangId && !tuXong ? "Đã hoàn thành" : nhanLyDo(match.lyDoKetThuc)}
                    </span>
                    {!tuXong && <div className={styles.listActions}>
                      <button
                        onClick={() => onReviewMatch(item)}
                        title="Xem lại toàn bộ diễn biến trận này (chỉ đọc)">
                        <Eye size={15} /> Xem lại
                      </button>
                      <button
                        onClick={() => openEdit(item)}
                        title="Sửa lại người thắng hoặc lý do">
                        <Pencil size={15} /> Sửa
                      </button>
                      <button
                        onClick={() => onReplay(match, event.id)}
                        title="Xoá kết quả, cho thi đấu lại từ đầu">
                        <RotateCcw size={15} /> Đấu lại
                      </button>
                    </div>}
                  </>
                ) : match.trangThai === "dang_thi" ? (
                  dangThiThat ? (
                    <span className={styles.playingTag}>Đang thi</span>
                  ) : live?.trangThai === "tam_dung" ? (
                    <span className={styles.pausedTag}>Tạm dừng</span>
                  ) : (
                    <span className={styles.waitTag}>Chờ bắt đầu</span>
                  )
                ) : readyToPlay ? (
                  <>
                    <button
                      className={match.id === nextId ? styles.btnPrimary : styles.btnGhost}
                      disabled={trueCourtBusy}
                      onClick={() => onStart(event.id, match.id)}
                      title={
                        courtHasPendingStart
                          ? `Thay trận đang chờ bắt đầu ở ${courtName} bằng trận này`
                          : undefined
                      }>
                      Bắt đầu tại {courtName}
                    </button>
                    <div className={styles.quickResultActions}>
                      <span>Xử nhanh:</span>
                      <button
                        className={styles.quickDo}
                        disabled={trueCourtBusy}
                        onClick={() => openQuickFinish(item, "do")}
                        title="Xử Đỏ thắng, không qua chấm điểm — cần chọn lý do">
                        Đỏ thắng
                      </button>
                      <button
                        className={styles.quickXanh}
                        disabled={trueCourtBusy}
                        onClick={() => openQuickFinish(item, "xanh")}
                        title="Xử Xanh thắng, không qua chấm điểm — cần chọn lý do">
                        Xanh thắng
                      </button>
                      <button
                        className={styles.quickNone}
                        disabled={trueCourtBusy}
                        onClick={() => openQuickFinish(item, null)}
                        title="Cả hai VĐV cùng bị loại hoặc bỏ cuộc, không ai vào vòng sau">
                        Cả hai thua
                      </button>
                    </div>
                  </>
                ) : (
                  <span className={styles.waitTag}>Chờ xác định VĐV</span>
                )}
              </div>
            </div>
          );
        })}

        {numbered.length === 0 && (
          <p className={styles.empty}>
            Chưa có trận nào — vào Nội dung & bốc thăm để bốc thăm trước.
          </p>
        )}
        {numbered.length > 0 && filtered.length === 0 && (
          <p className={styles.empty}>
            Không có trận nào phù hợp với tìm kiếm hoặc bộ lọc hiện tại.
          </p>
        )}
      </div>

      {editingItem && (
        <Modal
          title={`Sửa kết quả — #${editingItem.so} ${editingItem.event.tenDayDu}`}
          onClose={() => setEditingItem(null)}>
          <div className={styles.settingsForm}>
            <label className={styles.field}>
              <span>Lý do</span>
              <select
                value={editLyDo}
                onChange={(e) => setEditLyDo(e.target.value as LyDoKetThuc)}>
                {LY_DO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <div className={nut.pickRow}>
              <button
                className={nut.pickDoBig}
                onClick={() => {
                  onEditResult(
                    editingItem.match,
                    editingItem.event.id,
                    editLyDo,
                    "do",
                  );
                  setEditingItem(null);
                }}>
                <small>Đỏ thắng</small>
                <strong>{athleteName(editingItem.match.athleteRedId)}</strong>
              </button>
              <button
                className={nut.pickXanhBig}
                onClick={() => {
                  onEditResult(
                    editingItem.match,
                    editingItem.event.id,
                    editLyDo,
                    "xanh",
                  );
                  setEditingItem(null);
                }}>
                <small>Xanh thắng</small>
                <strong>{athleteName(editingItem.match.athleteBlueId)}</strong>
              </button>
              <button
                className={nut.pickNone}
                onClick={() => {
                  onEditResult(
                    editingItem.match,
                    editingItem.event.id,
                    "hai_ben_bi_loai",
                    null,
                  );
                  setEditingItem(null);
                }}>
                <strong>Cả hai bị loại hoặc bỏ cuộc</strong>
                <small>Không ai thắng, không ai vào vòng sau</small>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {quickFinishItem && (
        <Modal
          title={`Xác nhận kết quả nhanh — #${quickFinishItem.so} ${quickFinishItem.event.tenDayDu}`}
          onClose={() => setQuickFinishItem(null)}>
          <div className={styles.settingsForm}>
            {quickFinishSide ? (
              <p>
                <strong>
                  {athleteName(
                    quickFinishSide === "do"
                      ? quickFinishItem.match.athleteRedId
                      : quickFinishItem.match.athleteBlueId,
                  )}
                </strong>{" "}
                ({quickFinishSide === "do" ? "Đỏ" : "Xanh"}) sẽ thắng — không
                qua chấm điểm.
              </p>
            ) : (
              <p>
                <strong>{athleteName(quickFinishItem.match.athleteRedId)}</strong> (Đỏ) và{" "}
                <strong>{athleteName(quickFinishItem.match.athleteBlueId)}</strong> (Xanh) cùng bị
                loại hoặc bỏ cuộc. Không ai vào vòng sau, người ở nhánh bên kia sẽ thắng luôn trận
                kế tiếp.
              </p>
            )}
            {quickFinishSide && <label className={styles.field}>
              <span>Lý do (bắt buộc chọn)</span>
              <select
                value={quickLyDo}
                onChange={(e) =>
                  setQuickLyDo(e.target.value as LyDoKetThuc | "")
                }>
                <option value="" disabled>
                  — Chọn lý do —
                </option>
                {LY_DO_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>}
            <div className={styles.modalActions}>
              <button
                className={styles.btnPrimary}
                disabled={quickLyDo === ""}
                onClick={() => {
                  if (quickLyDo === "") return;
                  onQuickFinish(
                    quickFinishItem.event.id,
                    quickFinishItem.match.id,
                    quickFinishSide,
                    quickLyDo,
                  );
                  setQuickFinishItem(null);
                }}>
                Xác nhận
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

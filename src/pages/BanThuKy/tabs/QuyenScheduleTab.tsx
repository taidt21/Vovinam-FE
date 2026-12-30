/** @format */

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { QuyenJudgeScoreWire } from "../../../lib/api/quyenJudgeScoreApi";
import type { QuyenLuotHoanThanhWire } from "../../../lib/api/quyenLuotApi";
import { tinhDiemQuyenTongHop } from "../../../lib/domain/quyenScoring";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import type { QuyenItem } from "../types";
import {
  quyenKeyOf,
  scoreMatchesQuyenItem,
  LY_DO_KET_THUC_QUYEN_LABEL,
} from "../helpers";
import { khopTuKhoa } from "../../../lib/utils/text";
import styles from "../BanThuKy.module.scss";

type QuyenFilter = "tat_ca" | "cho_thi" | "da_xong";

const FILTERS: { value: QuyenFilter; label: string }[] = [
  { value: "tat_ca", label: "Tất cả" },
  { value: "cho_thi", label: "Chờ thi" },
  { value: "da_xong", label: "Đã xong" },
];

export default function QuyenScheduleTab({
  items,
  quyenJudgeScores,
  quyenLuotHoanThanh,
  courtName,
  onStart,
}: {
  items: QuyenItem[];
  quyenJudgeScores: QuyenJudgeScoreWire[];
  quyenLuotHoanThanh: QuyenLuotHoanThanhWire[];
  courtName: string;
  onStart: (item: QuyenItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<QuyenFilter>("tat_ca");

  const rows = useMemo(
    () =>
      items.map((item) => {
        const scores = quyenJudgeScores.filter((s) =>
          scoreMatchesQuyenItem(s, item),
        );
        const tongHop = tinhDiemQuyenTongHop(scores.map((s) => s.diem));
        const hoanThanh = quyenLuotHoanThanh.find(
          (x) =>
            x.eventId === item.event.id &&
            x.athleteId === item.athleteId &&
            x.teamId === item.teamId,
        );
        return { item, scores, tongHop, hoanThanh };
      }),
    [items, quyenJudgeScores, quyenLuotHoanThanh],
  );

  const completedCount = rows.filter(
    ({ hoanThanh }) => !!hoanThanh,
  ).length;
  const counts = {
    tat_ca: rows.length,
    cho_thi: rows.length - completedCount,
    da_xong: completedCount,
  };
  // Chỉ lượt kế tiếp có nút đỏ, các lượt sau dùng nút viền cho dễ nhìn.
  const next = rows.find((row) => !row.hoanThanh && row.tongHop === null)?.item;

  const filtered = useMemo(() => {
    return rows.filter(({ item, hoanThanh }) => {
      const done = !!hoanThanh;
      if (filter === "cho_thi" && done) return false;
      if (filter === "da_xong" && !done) return false;
      const searchable = [
        `#${item.so}`,
        item.event.tenDayDu,
        formatEventNhomTuoi(item.event.nhomTuoi),
        item.label,
        item.sub,
        ...(item.thanhVien ?? []).map((t) => t.hoTen),
      ]
        .join(" ");
      return khopTuKhoa(searchable, query);
    });
  }, [rows, query, filter]);

  return (
    <section className={styles.schedule} aria-label="Lịch thi đấu quyền">
      <div className={styles.scheduleToolbar}>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nội dung, VĐV hoặc đội..."
            aria-label="Tìm lượt thi quyền"
          />
        </label>
        <div className={styles.scheduleFilters}>
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}>
              {label} <span>{counts[value]}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        {filtered.map(({ item, scores, tongHop, hoanThanh }) => {
          return (
            <div
              key={quyenKeyOf(item.event.id, item.athleteId, item.teamId)}
              className={styles.scheduleRow}>
              <div className={styles.matchNumberBlock}>
                <strong>#{item.so}</strong>
                <span>{item.isTeam ? "Đội" : "Cá nhân"}</span>
              </div>

              <div className={styles.listInfo}>
                <div className={styles.eventMetaLine}>
                  {item.event.tenDayDu}
                  <span> · {formatEventNhomTuoi(item.event.nhomTuoi)}</span>
                </div>
                <div className={styles.performer}>
                  <strong>{item.label}</strong>
                  <span>{item.sub}</span>
                </div>
              </div>

              <div className={styles.quyenProgressArea}>
                {scores.length > 0 && (
                  <span className={styles.waitTag}>
                    Đã chấm {Math.min(scores.length, 5)}/5
                  </span>
                )}
                {/* Lượt bị dừng vì lý do khác thì không xếp hạng, dù giám định đã gửi đủ điểm. */}
                {hoanThanh?.lyDo === "hoan_thanh" && tongHop !== null ? (
                  <div className={styles.scoreResultBox}>
                    <span>Tổng điểm</span>
                    <strong>{tongHop.toFixed(2)}</strong>
                  </div>
                ) : hoanThanh ? (
                  <span className={styles.resultTag}>
                    {LY_DO_KET_THUC_QUYEN_LABEL[
                      hoanThanh.lyDo as keyof typeof LY_DO_KET_THUC_QUYEN_LABEL
                    ] ?? "Đã kết thúc"}
                  </span>
                ) : tongHop !== null ? (
                  <span className={styles.waitTag}>Đủ điểm, chưa xác nhận xong</span>
                ) : (
                  <button
                    className={item === next ? styles.btnPrimary : styles.btnGhost}
                    onClick={() => onStart(item)}>
                    Bắt đầu tại {courtName}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <p className={styles.empty}>
            Chưa có lượt thi quyền nào — vào Nội dung & bốc thăm để bốc thăm trước.
          </p>
        )}
        {items.length > 0 && filtered.length === 0 && (
          <p className={styles.empty}>
            Không có lượt thi nào phù hợp với tìm kiếm hoặc bộ lọc hiện tại.
          </p>
        )}
      </div>
    </section>
  );
}

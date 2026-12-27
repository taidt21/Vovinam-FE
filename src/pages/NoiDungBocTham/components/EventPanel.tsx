import { useState } from "react";
import { CheckCircle2, Search } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import { khopTuKhoa } from "../../../lib/utils/text";
import styles from "../NoiDungBocTham.module.scss";

// Danh sách nội dung bên trái, gom theo nhóm tuổi (events đã xếp sẵn theo nhóm).
export default function EventPanel({
  events,
  selectedId,
  drawnIds,
  soDangKy,
  onSelect,
}: {
  events: CompetitionEvent[];
  selectedId?: string;
  drawnIds: Set<string>;
  soDangKy: Map<string, number>;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [chiChuaBoc, setChiChuaBoc] = useState(false);

  const chuaBoc = events.filter((ev) => !drawnIds.has(ev.id)).length;
  const shown = events.filter(
    (ev) =>
      (!chiChuaBoc || !drawnIds.has(ev.id)) &&
      khopTuKhoa(ev.ten, search),
  );
  const groups = [...new Set(shown.map((ev) => ev.nhomTuoi))];

  const tenNhom = (nhom: CompetitionEvent["nhomTuoi"]) =>
    nhom === "hon_hop" ? "Nhóm tuổi hỗn hợp" : formatEventNhomTuoi(nhom);

  const trangThai = (ev: CompetitionEvent) => {
    const so = soDangKy.get(ev.id) ?? 0;
    const donVi = ev.hinhThucThi === "doi" ? "đội" : "VĐV";
    if (drawnIds.has(ev.id)) return `${so} ${donVi} · Đã bốc thăm`;
    if (so === 0) return "Chưa có đăng ký";
    return so < 2 ? `${so} ${donVi} · Chưa đủ để bốc thăm` : `${so} ${donVi}`;
  };

  return (
    <section className={styles.eventPanel} aria-label="Danh sách nội dung">
      <div className={styles.eventTools}>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <input
            placeholder="Tìm nội dung..."
            aria-label="Tìm nội dung"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className={styles.filterRow}>
          <button type="button" aria-pressed={!chiChuaBoc} onClick={() => setChiChuaBoc(false)}>
            Tất cả ({events.length})
          </button>
          <button type="button" aria-pressed={chiChuaBoc} onClick={() => setChiChuaBoc(true)}>
            Chưa bốc thăm ({chuaBoc})
          </button>
        </div>
      </div>

      <div className={styles.eventRows}>
        {groups.map((nhom) => (
          <div key={nhom} role="group" aria-label={tenNhom(nhom)}>
            <h3 className={styles.groupTitle}>{tenNhom(nhom)}</h3>
            {shown
              .filter((ev) => ev.nhomTuoi === nhom)
              .map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className={styles.eventRow}
                  aria-current={ev.id === selectedId}
                  onClick={() => onSelect(ev.id)}
                >
                  <span>
                    <strong>{ev.ten}</strong>
                    <small>{trangThai(ev)}</small>
                  </span>
                  {drawnIds.has(ev.id) && (
                    <CheckCircle2 size={18} className={styles.drawnIcon} aria-hidden="true" />
                  )}
                </button>
              ))}
          </div>
        ))}
        {shown.length === 0 && (
          <p className={styles.listEmpty}>
            {events.length === 0
              ? "Chưa có nội dung nào"
              : chiChuaBoc && !search
                ? "Tất cả nội dung đã bốc thăm"
                : "Không có nội dung phù hợp"}
          </p>
        )}
      </div>
    </section>
  );
}

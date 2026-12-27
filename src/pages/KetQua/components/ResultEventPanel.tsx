import { useState } from "react";
import { CheckCircle2, Search } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import { khopTuKhoa } from "../../../lib/utils/text";
import type { TienDo } from "../types";
import styles from "../KetQua.module.scss";

const tenNhom = (nhom: CompetitionEvent["nhomTuoi"]) =>
  nhom === "hon_hop" ? "Nhóm tuổi hỗn hợp" : formatEventNhomTuoi(nhom);

// Danh sách nội dung bên trái, gom theo nhóm tuổi (events đã xếp sẵn theo nhóm).
export default function ResultEventPanel({
  events,
  selectedId,
  tienDo,
  donVi,
  emptyText,
  onSelect,
}: {
  events: CompetitionEvent[];
  selectedId?: string;
  tienDo: Map<string, TienDo>;
  donVi: string;
  emptyText: string;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [chiCoKetQua, setChiCoKetQua] = useState(false);

  const coKetQua = (ev: CompetitionEvent) => !!tienDo.get(ev.id)?.coKetQua;
  const shown = events.filter(
    (ev) =>
      (!chiCoKetQua || coKetQua(ev)) &&
      khopTuKhoa(`${ev.ten} ${tenNhom(ev.nhomTuoi)}`, search),
  );
  const groups = [...new Set(shown.map((ev) => ev.nhomTuoi))];

  const trangThai = (ev: CompetitionEvent) => {
    const { xong, tong, coKetQua: daCo, choPhanHang } = tienDo.get(ev.id)!;
    if (daCo) return "Đã có kết quả";
    if (choPhanHang) return "Chờ phân hạng";
    return xong > 0 ? `Đã xong ${xong}/${tong} ${donVi}` : `Chưa thi · ${tong} ${donVi}`;
  };

  return (
    <section className={styles.eventPanel} aria-label="Danh sách nội dung">
      <div className={styles.eventTools}>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <input
            placeholder="Tìm nội dung, nhóm tuổi..."
            aria-label="Tìm nội dung"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className={styles.filterRow}>
          <button type="button" aria-pressed={!chiCoKetQua} onClick={() => setChiCoKetQua(false)}>
            Tất cả ({events.length})
          </button>
          <button type="button" aria-pressed={chiCoKetQua} onClick={() => setChiCoKetQua(true)}>
            Có kết quả ({events.filter(coKetQua).length})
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
                  {coKetQua(ev) && (
                    <CheckCircle2 size={18} className={styles.doneIcon} aria-hidden="true" />
                  )}
                </button>
              ))}
          </div>
        ))}
        {shown.length === 0 && (
          <p className={styles.listEmpty}>
            {events.length === 0
              ? emptyText
              : chiCoKetQua && !search
                ? "Chưa có nội dung nào có kết quả"
                : "Không có nội dung phù hợp"}
          </p>
        )}
      </div>
    </section>
  );
}

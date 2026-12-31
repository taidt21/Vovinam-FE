import { useState } from "react";
import { Search } from "lucide-react";
import type { CompetitionEvent } from "../../../types";
import { gioiTinhLabel, soNguoiLabel } from "../../../lib/utils/eventLabels";
import { formatEventNhomTuoi } from "../../../lib/utils/nhomTuoi";
import { khopTuKhoa } from "../../../lib/utils/text";
import styles from "../DoanVaVDV.module.scss";
import type { AthleteFormState } from "../types";

// Chỉ hiện nội dung hợp giới tính và nhóm tuổi của VĐV, máy chủ cũng chặn. Nội dung đã chọn
// mà không còn hợp (vừa đổi giới tính, nhóm tuổi) vẫn hiện để bỏ chọn.
export default function EventPicker({
  events,
  form,
  onToggle,
}: {
  events: CompetitionEvent[];
  form: AthleteFormState;
  onToggle: (event: CompetitionEvent) => void;
}) {
  const [search, setSearch] = useState("");
  const phuHop = (ev: CompetitionEvent) =>
    (ev.gioiTinh === "hon_hop" || ev.gioiTinh === form.gioiTinh) &&
    (ev.nhomTuoi === "hon_hop" || ev.nhomTuoi === form.nhomTuoi);
  // Đã bốc thăm thì không đổi được nữa, để xuống cuối nhóm.
  const shown = events
    .filter((ev) => khopTuKhoa(`${ev.tenDayDu} ${formatEventNhomTuoi(ev.nhomTuoi)}`, search))
    .sort((a, b) => Number(a.daBocTham ?? false) - Number(b.daBocTham ?? false));
  // Hạng cân đã bốc thăm thì không bỏ được, nên cũng không đổi sang hạng cân khác.
  const khoaDoiKhang = events.some(
    (ev) => ev.loai === "doi_khang" && ev.daBocTham && form.eventIds.includes(ev.id),
  );
  const groups = [
    {
      ten: "Đối kháng, chỉ chọn 1 nội dung",
      list: shown.filter((ev) => phuHop(ev) && ev.loai === "doi_khang"),
    },
    { ten: "Quyền", list: shown.filter((ev) => phuHop(ev) && ev.loai === "quyen") },
    {
      ten: "Không hợp giới tính hoặc nhóm tuổi, hãy bỏ chọn",
      list: shown.filter((ev) => !phuHop(ev) && form.eventIds.includes(ev.id)),
    },
  ];

  return (
    <fieldset className={styles.eventPicker}>
      <legend>
        Nội dung đăng ký <span className={styles.countBadge}>Đã chọn {form.eventIds.length}</span>
      </legend>
      <label className={styles.searchBox}>
        <Search size={16} aria-hidden="true" />
        <input
          placeholder="Tìm nội dung..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          aria-label="Tìm nội dung đăng ký"
        />
      </label>
      <div className={styles.eventOptions}>
        {groups.map(
          ({ ten, list }) =>
            list.length > 0 && (
              <div key={ten}>
                <h3>{ten}</h3>
                <div>
                  {list.map((ev) => (
                    <label key={ev.id} className={styles.eventOption}>
                      <input
                        type="checkbox"
                        checked={form.eventIds.includes(ev.id)}
                        disabled={
                          ev.daBocTham ||
                          (khoaDoiKhang && ev.loai === "doi_khang" && !form.eventIds.includes(ev.id))
                        }
                        onChange={() => onToggle(ev)}
                      />
                      <span>
                        {ev.tenNgan}
                        <small>
                          {[
                            gioiTinhLabel(ev.gioiTinh),
                            formatEventNhomTuoi(ev.nhomTuoi),
                            soNguoiLabel(ev),
                            ev.daBocTham && "đã bốc thăm, không đổi được",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ),
        )}
        {groups.every(({ list }) => list.length === 0) && (
          <p className={styles.teamsEmpty}>
            {events.length === 0 ? "Giải chưa có nội dung thi nào." : "Không có nội dung phù hợp."}
          </p>
        )}
      </div>
    </fieldset>
  );
}

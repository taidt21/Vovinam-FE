/** @format */

import { useMemo, useState } from "react";
import { CheckCircle2, Search, Smartphone } from "lucide-react";
import type { CourtBasic } from "../../../lib/utils/courts";
import {
  updateTrongTai,
  boChonTrongTai,
  type TrongTaiWire,
} from "../../../lib/api/trongTaiApi";
import { getGanSan } from "../../../lib/api/adminAuth";
import { khopTuKhoa } from "../../../lib/utils/text";
import styles from "../BanThuKy.module.scss";

const VI_TRI_GIAM_DINH = [1, 2, 3, 4, 5] as const;

export default function TrongTaiTab({
  courts,
  trongTaiList,
  onRefresh,
}: {
  courts: CourtBasic[];
  trongTaiList: TrongTaiWire[];
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const ganSan = getGanSan();

  const doiViTri = async (t: TrongTaiWire, thuTu: number | null) => {
    try {
      await updateTrongTai(t.id, {
        hoTen: t.hoTen,
        courtId: t.courtId,
        thuTuGiamDinh: thuTu,
        donVi: t.donVi,
      });
      onRefresh();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Đổi vị trí thất bại.");
    }
  };

  // courtId === "" nghĩa là trả về hồ chưa gán sân — reset luôn cả vị
  // trí giám định, số cũ gắn với sân cũ không còn ý nghĩa gì nữa.
  const doiSan = async (t: TrongTaiWire, courtId: string) => {
    try {
      await updateTrongTai(t.id, {
        hoTen: t.hoTen,
        courtId: courtId || null,
        thuTuGiamDinh: null,
        donVi: t.donVi,
      });
      onRefresh();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Đổi sân thất bại.");
    }
  };

  // Dành cho lúc điện thoại trọng tài hết pin/hỏng/đổi máy giữa chừng —
  // họ không tự bấm "Đổi tên" trên máy cũ được nữa (máy đó không dùng
  // được), nên BTC cần cách chủ động nhả khoá hộ để họ chọn lại trên
  // máy khác. Dùng lại đúng API "/bo-chon" (vốn để trọng tài tự gọi),
  // không cần API riêng.
  const resetLuaChon = async (t: TrongTaiWire) => {
    if (
      !window.confirm(
        `Cho phép chọn lại tên "${t.hoTen}" trên máy khác? Chỉ làm việc này khi chắc chắn máy cũ của họ không còn dùng được nữa.`,
      )
    )
      return;
    try {
      await boChonTrongTai(t.id);
      onRefresh();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Reset thất bại — thử lại.");
    }
  };

  const dangTim = search.trim() !== "";
  const filteredList = useMemo(
    () => trongTaiList.filter((t) => khopTuKhoa(t.hoTen, search)),
    [trongTaiList, search],
  );

  const soDangCham = trongTaiList.filter(
    (t) => t.courtId && t.thuTuGiamDinh !== null,
  ).length;
  const soDuBi = trongTaiList.filter(
    (t) => t.courtId && t.thuTuGiamDinh === null,
  ).length;

  return (
    <section className={styles.trongTai} aria-label="Phân công trọng tài">
      <div className={styles.trongTaiHead}>
        <div>
          <h2>Trọng tài & giám định</h2>
          <p>
            {trongTaiList.length} trọng tài · {soDangCham} đang chấm · {soDuBi} dự bị. Thêm,
            sửa, xoá trọng tài ở trang Thiết lập giải.
          </p>
        </div>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên trọng tài..."
            aria-label="Tìm trọng tài"
          />
        </label>
      </div>

      <div className={styles.courtGrid}>
        {courts.map((court) => {
          const allCourtPeople = trongTaiList.filter((t) => t.courtId === court.id);
          const visible = filteredList.filter((t) => t.courtId === court.id);
          const groups = [
            {
              ten: "Giám định",
              trong: "Chưa xếp ai vào vị trí 1–5.",
              nguoi: visible
                .filter((t) => t.thuTuGiamDinh !== null)
                .sort(
                  (a, b) =>
                    (a.thuTuGiamDinh ?? 99) - (b.thuTuGiamDinh ?? 99) ||
                    a.hoTen.localeCompare(b.hoTen, "vi"),
                ),
            },
            {
              ten: "Dự bị",
              trong: "Không có trọng tài dự bị.",
              nguoi: visible
                .filter((t) => t.thuTuGiamDinh === null)
                .sort((a, b) => a.hoTen.localeCompare(b.hoTen, "vi")),
            },
          ];
          const occupied = new Set(allCourtPeople.map((t) => t.thuTuGiamDinh));
          const thieu = VI_TRI_GIAM_DINH.filter((n) => !occupied.has(n));

          return (
            <section key={court.id} className={styles.courtCard}>
              <header>
                <h3>{court.ten}</h3>
                {thieu.length === 0 ? (
                  <span className={styles.badgeDone}>
                    <CheckCircle2 size={14} aria-hidden="true" /> Đủ 5 giám định
                  </span>
                ) : (
                  <span className={styles.badgeWarn}>
                    {thieu.length === 5
                      ? "Chưa có giám định"
                      : `Thiếu giám định ${thieu.join(", ")}`}
                  </span>
                )}
              </header>

              {visible.length === 0 ? (
                <p className={styles.courtEmpty}>
                  {dangTim && allCourtPeople.length > 0
                    ? `Không có trọng tài khớp “${search.trim()}” tại ${court.ten}.`
                    : "Chưa có trọng tài nào ở sân này."}
                </p>
              ) : (
                groups.map(({ ten, trong, nguoi }) => (
                  <div key={ten} className={styles.courtGroup}>
                    <h4>
                      {ten} ({nguoi.length})
                    </h4>
                    {nguoi.length === 0 ? (
                      <p className={styles.courtEmpty}>{trong}</p>
                    ) : (
                      nguoi.map((t) => (
                        <TrongTaiRow
                          key={t.id}
                          t={t}
                          courts={courts}
                          onPositionChange={doiViTri}
                          onCourtChange={doiSan}
                          onResetLuaChon={resetLuaChon}
                          chiXem={ganSan !== null && court.id !== ganSan}
                        />
                      ))
                    )}
                  </div>
                ))
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

function TrongTaiRow({
  t,
  courts,
  onPositionChange,
  onCourtChange,
  onResetLuaChon,
  chiXem,
}: {
  t: TrongTaiWire;
  courts: CourtBasic[];
  onPositionChange: (t: TrongTaiWire, thuTu: number | null) => void;
  onCourtChange: (t: TrongTaiWire, courtId: string) => void;
  onResetLuaChon: (t: TrongTaiWire) => void;
  chiXem: boolean;
}) {
  return (
    <div className={styles.personRow}>
      <span className={styles.judgeIndex} aria-hidden="true">
        {t.thuTuGiamDinh ?? "–"}
      </span>
      <strong>{t.hoTen}</strong>

      <div className={styles.personControls}>
        {t.daChonThietBi && !chiXem && (
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => onResetLuaChon(t)}
            aria-label={`Reset lựa chọn của ${t.hoTen}`}
            title="Cho phép chọn lại tên này trên máy khác (dùng khi điện thoại của họ hết pin/hỏng)">
            <Smartphone size={16} aria-hidden="true" /> <span>Reset lựa chọn</span>
          </button>
        )}
        <select
          aria-label={`Vị trí của ${t.hoTen}`}
          value={t.thuTuGiamDinh ?? ""}
          disabled={chiXem}
          onChange={(e) =>
            onPositionChange(
              t,
              e.target.value ? Number(e.target.value) : null,
            )
          }>
          <option value="">Dự bị</option>
          {VI_TRI_GIAM_DINH.map((n) => (
            <option key={n} value={n}>
              Giám định {n}
            </option>
          ))}
        </select>
        <select
          aria-label={`Sân của ${t.hoTen}`}
          value={t.courtId ?? ""}
          disabled={chiXem}
          onChange={(e) => onCourtChange(t, e.target.value)}>
          {courts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.ten}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

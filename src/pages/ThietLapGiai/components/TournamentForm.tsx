import type { ReactNode } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import styles from "../ThietLapGiai.module.scss";
import type { TournamentSettings } from "../hooks/useTournamentSettings";

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.settingSection}>
      <div>
        <h2>{title}</h2>
        <p className={styles.hint}>{hint}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

const MEDALS = [
  { key: "heSoVang", label: "Vàng", name: "HCV", className: styles.medalGold },
  { key: "heSoBac", label: "Bạc", name: "HCB", className: styles.medalSilver },
  { key: "heSoDong", label: "Đồng", name: "HCĐ", className: styles.medalBronze },
] as const;

export default function TournamentForm({ settings }: { settings: TournamentSettings }) {
  const { tournament, form, setForm, savingTournament, dirty, handleSubmitTournament } =
    settings;

  const rule = (key: "choPhepHiepPhu" | "choPhepDongHangBaQuyen", ten: string, moTa: string) => (
    <label className={styles.ruleRow}>
      <span>
        <strong>{ten}</strong>
        <small>{moTa}</small>
      </span>
      <span className={styles.switch}>
        <input
          type="checkbox"
          role="switch"
          aria-label={ten}
          checked={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
        />
        <span aria-hidden="true">{form[key] ? "Bật" : "Tắt"}</span>
      </span>
    </label>
  );

  return (
    <form className={styles.tournamentCard} onSubmit={handleSubmitTournament}>
      <div className={styles.saveBar}>
        <span
          className={`${styles.saveState} ${dirty ? styles.saveStateDirty : ""}`}
          role="status"
        >
          {dirty ? (
            <>
              <CircleAlert size={18} aria-hidden="true" /> Có thay đổi chưa lưu
            </>
          ) : tournament ? (
            <>
              <CheckCircle2 size={18} aria-hidden="true" /> Đã lưu cấu hình
            </>
          ) : (
            "Chưa tải được cấu hình"
          )}
        </span>
        <button type="submit" className={styles.btnPrimary} disabled={savingTournament}>
          {savingTournament ? "Đang lưu..." : "Lưu cấu hình"}
        </button>
      </div>

      <Section title="Thông tin cơ bản" hint="Tên giải và số sân dùng ở mọi màn hình.">
        <div className={styles.basicInfoGrid}>
          <label className={styles.field}>
            <span>
              Tên giải <span className={styles.required}>*</span>
            </span>
            <input
              type="text"
              value={form.ten}
              onChange={(e) => setForm({ ...form, ten: e.target.value })}
              placeholder="VD: Giải Vovinam Trẻ Toàn quốc 2026"
              required
            />
          </label>
          <label className={styles.field}>
            <span>
              Số sân / thảm <span className={styles.required}>*</span>
            </span>
            <input
              type="number"
              min={1}
              max={50}
              value={form.soSan}
              onChange={(e) => setForm({ ...form, soSan: Number(e.target.value) })}
              required
            />
            {tournament && form.soSan < tournament.soSan && (
              <small>Hãy giải phóng các sân sắp bỏ và kiểm tra lại phân công thư ký, giám định.</small>
            )}
          </label>
        </div>
      </Section>

      <Section title="Luật thi" hint="Áp dụng cho tất cả các sân ngay sau khi lưu.">
        <div className={styles.ruleList}>
          {rule(
            "choPhepHiepPhu",
            "Hiệp phụ điểm vàng",
            "Hòa sau hiệp cuối thì thi thêm hiệp phụ, ai ghi điểm trước sẽ thắng.",
          )}
          <div className={styles.ruleRow}>
            <span>
              <strong>Cửa sổ đồng thuận đối kháng</strong>
              <small>
                Ít nhất 3/5 giám định bấm cùng màu trong khoảng này thì ghi điểm, theo mức có
                nhiều phiếu hơn.
              </small>
            </span>
            <span className={styles.numberInput}>
              <input
                type="number"
                min={0.5}
                max={5}
                step={0.1}
                aria-label="Cửa sổ đồng thuận (giây)"
                value={form.cuaSoDongThuanGiay}
                onChange={(e) =>
                  setForm({ ...form, cuaSoDongThuanGiay: Number(e.target.value) })
                }
              />
              giây
            </span>
          </div>
          {rule(
            "choPhepDongHangBaQuyen",
            "Đồng huy chương đồng nội dung Quyền",
            "Hạng 4 cũng nhận HCĐ như hạng 3. Không áp dụng cho Đối kháng.",
          )}
        </div>
      </Section>

      <Section
        title="Hệ số huy chương"
        hint="Số điểm mỗi huy chương mang về cho đoàn khi xếp hạng theo điểm."
      >
        <div className={styles.medalGrid}>
          {MEDALS.map((m) => (
            <label key={m.key} className={`${styles.medal} ${m.className}`}>
              <span>
                <span className={styles.medalDot} aria-hidden="true" /> {m.label}
              </span>
              <span className={styles.numberInput}>
                <input
                  type="number"
                  min={0}
                  aria-label={`Hệ số ${m.name}`}
                  value={form[m.key]}
                  onChange={(e) => setForm({ ...form, [m.key]: Number(e.target.value) })}
                />
                điểm
              </span>
            </label>
          ))}
        </div>
        <p className={styles.formula}>
          Điểm đoàn ={" "}
          <strong>
            HCV × {form.heSoVang} + HCB × {form.heSoBac} + HCĐ × {form.heSoDong}
          </strong>
        </p>
      </Section>

      <Section
        title="Tiêu đề in trên thẻ"
        hint="In phía trên mọi loại thẻ, có thể gõ nhiều dòng. Để trống thì không in."
      >
        <textarea
          className={styles.cardHeadingInput}
          rows={3}
          aria-label="Tiêu đề in trên thẻ"
          placeholder="GIẢI VOVINAM HÒA BÌNH MỞ RỘNG 2026"
          value={form.tieuDeThe}
          onChange={(e) => setForm({ ...form, tieuDeThe: e.target.value })}
        />
      </Section>
    </form>
  );
}

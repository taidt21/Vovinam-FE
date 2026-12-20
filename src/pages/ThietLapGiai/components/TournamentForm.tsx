import styles from "../ThietLapGiai.module.scss";
import type { TournamentSettings } from "../hooks/useTournamentSettings";

export default function TournamentForm({ settings }: { settings: TournamentSettings }) {
  const { tournament, form, setForm, savingTournament, handleSubmitTournament } = settings;
  return (
    <form
      className={`${styles.card} ${styles.tournamentCard}`}
      onSubmit={handleSubmitTournament}
    >
      <div className={styles.tournamentHeader}>
        <div>
          <span className={styles.sectionEyebrow}>Cấu hình giải đấu</span>
          <h2 className={styles.tournamentTitle}>Thông tin & quy tắc vận hành</h2>
          <p className={styles.tournamentIntro}>
            Những thiết lập này ảnh hưởng trực tiếp đến Bàn thư ký, cách xử lý kết quả và bảng
            tổng sắp. Nên kiểm tra lại trước khi giải bắt đầu.
          </p>
        </div>

        {tournament && (
          <span className={styles.savedBadge}>
            <span className={styles.savedDot} />
            Đã có cấu hình
          </span>
        )}
      </div>

      <div className={styles.tournamentContent}>
        <section className={styles.settingSection}>
          <div className={styles.settingSectionHead}>
            <div>
              <span className={styles.settingIndex}>01</span>
              <div>
                <h3>Thông tin cơ bản</h3>
                <p>Tên giải và số sân/thảm được sử dụng trong suốt quá trình vận hành.</p>
              </div>
            </div>
          </div>

          <div className={styles.basicInfoGrid}>
            <label className={`${styles.field} ${styles.tournamentNameField}`}>
              <span className={styles.fieldLabel}>
                Tên giải <span className={styles.required}>*</span>
              </span>
              <input
                className={styles.largeInput}
                type="text"
                value={form.ten}
                onChange={(e) => setForm({ ...form, ten: e.target.value })}
                placeholder="VD: Giải Vovinam Trẻ Toàn quốc 2026"
                required
              />
            </label>

            <label className={styles.field}>
              <span className={styles.fieldLabel}>
                Số sân / thảm <span className={styles.required}>*</span>
              </span>
              <div className={styles.courtInputWrap}>
                <input
                  className={styles.largeInput}
                  type="number"
                  min={1}
                  value={form.soSan}
                  onChange={(e) => setForm({ ...form, soSan: Number(e.target.value) })}
                  required
                />
                <span className={styles.inputSuffix}>sân</span>
              </div>
            </label>
          </div>
        </section>

        <section className={styles.settingSection}>
          <div className={styles.settingSectionHead}>
            <div>
              <span className={styles.settingIndex}>02</span>
              <div>
                <h3>Luật xử lý kết quả</h3>
                <p>Bật hoặc tắt các quy tắc đặc biệt của Đối kháng và Quyền.</p>
              </div>
            </div>
          </div>

          <div className={styles.ruleGrid}>
            <label className={styles.ruleOption}>
              <div className={styles.ruleOptionMain}>
                <input
                  className={styles.ruleCheckbox}
                  type="checkbox"
                  checked={form.choPhepHiepPhu}
                  onChange={(e) => setForm({ ...form, choPhepHiepPhu: e.target.checked })}
                />
                <span className={styles.switchVisual} aria-hidden="true">
                  <span />
                </span>
                <div>
                  <strong>Hiệp phụ điểm vàng</strong>
                  <span>
                    Khi hoà sau hiệp cuối, thi thêm hiệp phụ và ai ghi điểm trước sẽ thắng.
                  </span>
                </div>
              </div>
              <span
                className={`${styles.ruleStatus} ${
                  form.choPhepHiepPhu ? styles.ruleStatusOn : ""
                }`}
              >
                {form.choPhepHiepPhu ? "Đang bật" : "Đang tắt"}
              </span>
            </label>

            <div className={styles.ruleOption}>
              <div className={styles.ruleOptionMain}>
                <div>
                  <strong>Cửa sổ đồng thuận đối kháng</strong>
                  <span>
                    Đủ 3/5 trọng tài bấm cùng màu (đỏ/xanh) trong đúng khoảng thời gian này
                    thì hệ thống chốt điểm ngay.
                  </span>
                </div>
              </div>
              <span className={styles.coefficientInput}>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.1}
                  aria-label="Cửa sổ đồng thuận (giây)"
                  value={form.cuaSoDongThuanGiay}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      cuaSoDongThuanGiay: Number(e.target.value),
                    })
                  }
                />
                <span>giây</span>
              </span>
            </div>

            <label className={styles.ruleOption}>
              <div className={styles.ruleOptionMain}>
                <input
                  className={styles.ruleCheckbox}
                  type="checkbox"
                  checked={form.choPhepDongHangBaQuyen}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      choPhepDongHangBaQuyen: e.target.checked,
                    })
                  }
                />
                <span className={styles.switchVisual} aria-hidden="true">
                  <span />
                </span>
                <div>
                  <strong>Đồng huy chương đồng nội dung Quyền</strong>
                  <span>
                    Hạng 4 cũng nhận HCĐ như hạng 3, dù điểm thấp hơn. Chỉ áp dụng cho Quyền,
                    không áp dụng cho Đối kháng.
                  </span>
                </div>
              </div>
              <span
                className={`${styles.ruleStatus} ${
                  form.choPhepDongHangBaQuyen ? styles.ruleStatusOn : ""
                }`}
              >
                {form.choPhepDongHangBaQuyen ? "Đang bật" : "Đang tắt"}
              </span>
            </label>
          </div>
        </section>

        <section className={styles.settingSection}>
          <div className={styles.settingSectionHead}>
            <div>
              <span className={styles.settingIndex}>03</span>
              <div>
                <h3>Hệ số tổng sắp huy chương</h3>
                <p>Điểm đoàn được tính từ số huy chương nhân với hệ số tương ứng.</p>
              </div>
            </div>
          </div>

          <div className={styles.medalCoefficientGrid}>
            <label className={`${styles.medalCoefficient} ${styles.medalGold}`}>
              <span className={styles.medalLabel}>
                <strong>HCV</strong>
                <span>Huy chương vàng</span>
              </span>
              <span className={styles.coefficientInput}>
                <input
                  type="number"
                  min={0}
                  aria-label="Hệ số HCV"
                  value={form.heSoVang}
                  onChange={(e) => setForm({ ...form, heSoVang: Number(e.target.value) })}
                />
                <span>điểm</span>
              </span>
            </label>

            <label className={`${styles.medalCoefficient} ${styles.medalSilver}`}>
              <span className={styles.medalLabel}>
                <strong>HCB</strong>
                <span>Huy chương bạc</span>
              </span>
              <span className={styles.coefficientInput}>
                <input
                  type="number"
                  min={0}
                  aria-label="Hệ số HCB"
                  value={form.heSoBac}
                  onChange={(e) => setForm({ ...form, heSoBac: Number(e.target.value) })}
                />
                <span>điểm</span>
              </span>
            </label>

            <label className={`${styles.medalCoefficient} ${styles.medalBronze}`}>
              <span className={styles.medalLabel}>
                <strong>HCĐ</strong>
                <span>Huy chương đồng</span>
              </span>
              <span className={styles.coefficientInput}>
                <input
                  type="number"
                  min={0}
                  aria-label="Hệ số HCĐ"
                  value={form.heSoDong}
                  onChange={(e) => setForm({ ...form, heSoDong: Number(e.target.value) })}
                />
                <span>điểm</span>
              </span>
            </label>
          </div>

          <div className={styles.formulaPreview}>
            <span>Công thức hiện tại</span>
            <strong>
              HCV × {form.heSoVang} + HCB × {form.heSoBac} + HCĐ × {form.heSoDong}
            </strong>
          </div>
        </section>

        <section className={styles.settingSection}>
          <div className={styles.settingSectionHead}>
            <div>
              <span className={styles.settingIndex}>04</span>
              <div>
                <h3>Tiêu đề in trên thẻ</h3>
                <p>
                  Hiện phía trên MỌI loại thẻ (VĐV, trọng tài...) — để trống thì không in dòng
                  nào. Gõ nhiều dòng nếu cần, ví dụ tên đơn vị tổ chức + tên giải.
                </p>
              </div>
            </div>
          </div>
          <textarea
            className={styles.tieuDeTheInput}
            rows={3}
            placeholder={"GIẢI VOVINAM HOÀ BÌNH MỞ RỘNG 2026"}
            value={form.tieuDeThe}
            onChange={(e) => setForm({ ...form, tieuDeThe: e.target.value })}
          />
        </section>
      </div>

      <div className={styles.tournamentFooter}>
        <div className={styles.savedSummary}>
          <span className={styles.savedDot} />
          <span>
            {tournament ? (
              <>
                Đã lưu: <strong>{tournament.ten}</strong> · {tournament.soSan} sân
              </>
            ) : (
              "Chưa có cấu hình được lưu"
            )}
          </span>
        </div>

        <button
          type="submit"
          className={`${styles.btnPrimary} ${styles.saveTournamentBtn}`}
          disabled={savingTournament}
        >
          {savingTournament ? "Đang lưu..." : "Lưu cấu hình"}
        </button>
      </div>
    </form>
  );
}

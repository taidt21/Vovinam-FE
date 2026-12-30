import { useState } from "react";
import { decideTie } from "../../../lib/api/standingsApi";
import { medalOfPlace, placeInTie, type Tie } from "../../../lib/domain/medals";
import styles from "../KetQua.module.scss";

const HUY_CHUONG = { 1: "HCV", 2: "HCB", 3: "HCĐ" };

// BTC xếp hạng các lượt bằng cả tổng điểm và điểm cao nhất.
export default function TieBreakPanel({
  eventId,
  tie,
  haiHuyChuongDong,
  nguoiThi,
  onSaved,
}: {
  eventId: string;
  tie: Tie;
  haiHuyChuongDong: boolean;
  nguoiThi: (orderId: string) => { ten: string; doan: string };
  onSaved: () => void;
}) {
  const [order, setOrder] = useState<(string | null)[]>(() => tie.orderIds.map(() => null));
  const [dangSua, setDangSua] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const chonHang = !tie.daPhanHang || dangSua;
  const hang = (index: number) => tie.firstPlace + index;
  const tenHuyChuong = (index: number) => {
    const medal = medalOfPlace(hang(index), haiHuyChuongDong);
    return medal ? HUY_CHUONG[medal] : "Không có huy chương";
  };

  const luu = async () => {
    setSaving(true);
    setError("");
    try {
      await decideTie(eventId, tie.signature, order as string[]);
      setDangSua(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa lưu được thứ hạng. Vui lòng thử lại.");
    } finally {
      setSaving(false);
      onSaved();
    }
  };

  return (
    <section className={styles.block}>
      <h3 className={styles.blockTitle}>
        {tie.daPhanHang ? "Thứ hạng BTC đã chọn" : "Phân hạng khi đồng điểm"}
      </h3>
      <p className={styles.blockNote}>
        {tie.orderIds.length} lượt cùng {tie.diem.toFixed(2)} điểm và cùng điểm cao nhất.
        {chonHang && " Chọn hạng cho từng lượt theo quyết định của BTC."}
        {dangSua && " Huy chương và tổng sắp sẽ đổi theo."}
      </p>
      <ol className={chonHang ? `${styles.resultList} ${styles.tieRows}` : styles.resultList}>
        {tie.orderIds.map((id, i) => {
          const { ten, doan } = nguoiThi(id);
          const viTri = order.indexOf(id);
          return (
            <li key={id}>
              {!chonHang && <span className={styles.orderNo}>{hang(i)}</span>}
              <div className={styles.person}>
                <strong>{ten}</strong>
                <small>{doan}</small>
              </div>
              {chonHang ? (
                <select
                  className={styles.tieSelect}
                  aria-label={`Hạng của ${ten}`}
                  value={viTri < 0 ? "" : viTri}
                  disabled={saving}
                  onChange={(e) =>
                    setOrder(placeInTie(order, id, Number(e.target.value), tie.orderIds))
                  }
                >
                  <option value="" disabled>
                    Chọn hạng
                  </option>
                  {order.map((_, index) => (
                    <option key={index} value={index}>
                      Hạng {hang(index)} – {tenHuyChuong(index)}
                    </option>
                  ))}
                </select>
              ) : (
                <div className={styles.score}>
                  <strong>{tenHuyChuong(i)}</strong>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {error && (
        <p role="alert" className={styles.tieError}>
          {error}
        </p>
      )}
      <div className={styles.tieActions}>
        {chonHang ? (
          <>
            {dangSua && (
              <button
                type="button"
                className={styles.btnGhost}
                disabled={saving}
                onClick={() => {
                  setDangSua(false);
                  setError("");
                }}
              >
                Hủy
              </button>
            )}
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={saving || order.includes(null)}
              onClick={luu}
            >
              {saving ? "Đang lưu..." : "Lưu thứ hạng"}
            </button>
          </>
        ) : (
          <button
            type="button"
            className={styles.btnGhost}
            onClick={() => {
              setOrder(tie.orderIds);
              setDangSua(true);
            }}
          >
            Sửa thứ hạng
          </button>
        )}
      </div>
    </section>
  );
}

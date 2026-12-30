import { useState } from "react";
import { Download, ExternalLink, RefreshCw } from "lucide-react";
import { apiDelete, apiDownload, apiPost, apiPut } from "../../../lib/api/api";
import { downloadBlob } from "../../../lib/utils/downloadBlob";
import { useWebResultsStatus, type WebResultsStatus } from "../../../lib/utils/useWebResultsStatus";
import styles from "../ThietLapGiai.module.scss";

const PATH = "/admin/ket-qua-web";

const gio = (value: string | null) =>
  value ? new Date(value).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";

function moTa({ web, bat, giaiKhac, guiLuc, loi, loiTu }: WebResultsStatus): string {
  if (bat && loi) return `Chưa gửi được từ ${gio(loiTu)}. ${loi} Phần mềm tự thử lại, kết quả không bị mất.`;
  if (bat) return guiLuc ? `Đã gửi lên ${web} lúc ${gio(guiLuc)}. Có kết quả mới là tự gửi tiếp.` : `Đang gửi lên ${web}...`;
  if (giaiKhac) return "Dữ liệu giải đã đổi nên phần mềm ngừng gửi. Kết quả đang hiện trên web vẫn giữ nguyên.";
  return loi ?? `Đang tắt. Kết quả mới không được đưa lên ${web}.`;
}

export default function WebResultsSection() {
  const { status, reload } = useWebResultsStatus(3000);
  const [code, setCode] = useState("");
  const [enteringCode, setEnteringCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await reload();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Chưa thực hiện được. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const enable = (maKetNoi?: string) =>
    run(async () => {
      await apiPut(PATH, { maKetNoi });
      setCode("");
      setEnteringCode(false);
    });

  const download = () =>
    run(async () => downloadBlob(await apiDownload(`${PATH}/tep`), "ket-qua-len-web.json"));

  return (
    <section className={styles.card}>
      <div className={styles.cardTitleRow}>
        <h2 className={styles.cardTitle}>Kết quả trên web</h2>
        {status?.web && (
          <span className={!status.bat ? styles.webOff : status.loi ? styles.webProblem : styles.webOn}>
            {!status.bat ? "Đang tắt" : status.loi ? "Chưa gửi được" : "Đang tự gửi"}
          </span>
        )}
      </div>
      <p className={styles.hint}>
        Tự đưa kết quả lên web sau mỗi trận để các đoàn xem thành tích hiện tại. Máy chủ cần có internet, ví dụ
        nối với điện thoại phát 4G. Mất mạng thì vẫn chấm bình thường, có mạng lại phần mềm tự gửi tiếp.
      </p>
      {status && !status.bat && (
        <p className={styles.hint}>
          Nối máy chủ với mạng của giải bằng dây mạng rồi mới cắm điện thoại. Nếu mạng của giải dùng Wi-Fi, Windows có
          thể tự ngắt Wi-Fi đó khi thấy mạng của điện thoại, làm các sân mất kết nối.
        </p>
      )}

      {status && (!status.web || enteringCode) && (
        <form
          className={styles.webConnect}
          onSubmit={(e) => {
            e.preventDefault();
            void enable(code);
          }}
        >
          <label className={styles.field}>
            Mã kết nối
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Dán mã chép từ trang quản trị web"
              autoComplete="off"
              spellCheck={false}
            />
            <span className={styles.fieldHint}>
              Lấy mã trong trang quản trị web, mục Đăng ký giải đấu, Kết quả trực tiếp.
            </span>
          </label>
          <div className={styles.actions}>
            <button type="submit" className={styles.btnPrimary} disabled={busy || !code.trim()}>
              Bật tự gửi
            </button>
            {status.web && (
              <button type="button" className={styles.btnGhost} onClick={() => setEnteringCode(false)}>
                Quay lại
              </button>
            )}
          </div>
        </form>
      )}

      {status?.web && !enteringCode && (
        <>
          <p className={styles.webState} role="status">
            {moTa(status)}
          </p>
          <div className={styles.actions}>
            {status.bat ? (
              <>
                {status.trang && (
                  <a className={styles.btnGhost} href={status.trang} target="_blank" rel="noreferrer">
                    <ExternalLink size={16} /> Mở trang kết quả
                  </a>
                )}
                <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run(() => apiPost(`${PATH}/gui-lai`, {}))}>
                  <RefreshCw size={16} /> Gửi lại ngay
                </button>
                <button type="button" className={styles.btnGhost} disabled={busy} onClick={() => run(() => apiDelete(PATH))}>
                  Tắt tự gửi
                </button>
              </>
            ) : (
              <>
                <button type="button" className={styles.btnPrimary} disabled={busy} onClick={() => enable()}>
                  Bật tự gửi lên {status.web}
                </button>
                <button type="button" className={styles.btnGhost} onClick={() => setEnteringCode(true)}>
                  Dùng mã kết nối khác
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.btnGhost}
              disabled={busy}
              onClick={download}
              title="Dùng khi máy chủ không có internet: chuyển tệp sang điện thoại có 4G rồi đưa lên ở trang quản trị web"
            >
              <Download size={16} /> Tải tệp kết quả
            </button>
          </div>
        </>
      )}
    </section>
  );
}

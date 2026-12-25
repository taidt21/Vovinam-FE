/** @format */

import { ensureJoinedCourt } from "../../lib/realtime/matchHubConnection";
import { serverNow } from "../../lib/realtime/serverClock";
import { useEffect, useRef, useState } from "react";
import { Check, Lock, Clock } from "lucide-react";
import { apiGet } from "../../lib/api/api";
import { watchHubData } from "../../lib/realtime/watchHubData";
import { fetchEvents } from "../../lib/api/eventsApi";
import {
  upsertQuyenJudgeScore,
  type QuyenJudgeScoreWire,
} from "../../lib/api/quyenJudgeScoreApi";
import { judgeHeaders } from "../../lib/api/trongTaiApi";
import { fetchPerformanceOrders } from "../../lib/api/performanceOrderApi";
import type { LiveQuyenState } from "../../types/liveQuyen";
import { formatEventNhomTuoi } from "../../lib/utils/nhomTuoi";
import AthleteAvatar from "../../components/AthleteAvatar/AthleteAvatar";
import { defaultPortrait } from "../../lib/utils/portrait";
import { useHubData } from "../../lib/realtime/useHubData";
import type { Identity } from "./TrongTai";
import styles from "./TrongTai.module.scss";

// Số giây tối thiểu nội dung phải chạy trước khi giám định được gửi
// điểm (trừ khi Bàn thư ký đã bấm kết thúc sớm hơn mốc này) — tránh
// việc gửi điểm ngay tức khắc khi chưa kịp xem đủ phần trình diễn.
const SO_GIAY_TOI_THIEU_TRUOC_KHI_GUI = 30;

export default function QuyenView({
  identity,
  live,
}: {
  identity: Identity;
  live: LiveQuyenState | null;
}) {
  const { trongTaiId, tenTrongTai, deviceToken } = identity;

  const { value: events } = useHubData("EventsChanged", fetchEvents, []);
  const { value: orders } = useHubData(
    "PerformanceOrdersChanged",
    fetchPerformanceOrders,
    [],
  );

  const nhomTuoiLabel = live
    ? formatEventNhomTuoi(events.find((e) => e.id === live.eventId)?.nhomTuoi ?? 1)
    : "";

  // Đếm trực tiếp mỗi lần render — orders chỉ vài chục tới vài trăm dòng
  // cả giải, không cần tối ưu bằng useMemo. laDongDoi lấy từ dòng đầu
  // tìm được (1 nội dung chỉ thuộc đúng 1 loại — cá nhân hoặc đồng đội
  // — không lẫn lộn).
  const cuaNoiDungNay = live ? orders.filter((o) => o.eventId === live.eventId) : [];
  const soLuongThamGia =
    cuaNoiDungNay.length > 0
      ? {
          soLuong: cuaNoiDungNay.length,
          laDongDoi: cuaNoiDungNay[0].teamId !== null,
        }
      : null;

  return (
    <QuyenScoringPanel
      key={
        live
          ? `${trongTaiId}::${live.courtId}::${live.eventId}::${live.orderId ?? ""}::${live.athleteId ?? ""}::${live.teamId ?? ""}::${live.replayOf ?? ""}`
          : "trong"
      }
      live={live}
      eventTen={live?.eventTen ?? "Chờ Bàn thư ký đưa VĐV vào"}
      nhomTuoiLabel={nhomTuoiLabel}
      soLuongThamGia={soLuongThamGia}
      trongTaiId={trongTaiId}
      tenTrongTai={tenTrongTai}
      deviceToken={deviceToken}
    />
  );
}

function QuyenScoringPanel({
  live,
  eventTen,
  nhomTuoiLabel,
  soLuongThamGia,
  trongTaiId,
  tenTrongTai,
  deviceToken,
}: {
  live: LiveQuyenState | null;
  eventTen: string;
  nhomTuoiLabel: string;
  soLuongThamGia: { soLuong: number; laDongDoi: boolean } | null;
  trongTaiId: string;
  tenTrongTai: string;
  deviceToken: string;
}) {
  const [existing, setExisting] = useState<QuyenJudgeScoreWire | undefined>(undefined);
  const [diemNhap, setDiemNhap] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Đồng hồ đếm lên tick mỗi giây LÚC ĐANG THI — chỉ để ép render lại,
  // cho mốc "đã chạy đủ 30 giây" bên dưới tự cập nhật đúng lúc, không
  // cần đợi 1 thay đổi nào khác (VD giám định gõ số) mới tính lại.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (live?.trangThai !== "dang_thi") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [live?.trangThai]);

  const [locked, setLocked] = useState<boolean | null>(null);
  const dirty = useRef(false);
  const subscription = useRef<ReturnType<typeof watchHubData> | null>(null);
  const eventId = live?.eventId,
    athleteId = live?.athleteId,
    teamId = live?.teamId;
  useEffect(() => {
    if (!eventId) return;
    const query = new URLSearchParams({ eventId, giamKhaoId: trongTaiId });
    if (athleteId) query.set("athleteId", athleteId);
    if (teamId) query.set("teamId", teamId);
    const stop = watchHubData(
      ["QuyenScoresChanged"],
      () =>
        apiGet<{ locked: boolean; score: QuyenJudgeScoreWire | null }>(
          `/quyen-judge-scores/judge?${query}`,
          judgeHeaders(deviceToken),
        ),
      (data) => {
        setLocked(data.locked);
        setExisting(data.score ?? undefined);
        if (!dirty.current) setDiemNhap(data.score ? String(data.score.diem) : "");
      },
      {
        accepts: (payload) => {
          const turn = payload as {
            eventId: string;
            athleteId: string | null;
            teamId: string | null;
            giamKhaoId?: string;
          } | null;
          return (
            turn?.eventId === eventId &&
            turn.athleteId === athleteId &&
            turn.teamId === teamId &&
            (!turn.giamKhaoId || turn.giamKhaoId === trongTaiId)
          );
        },
        invalidate: () => setLocked(null),
      },
    );
    subscription.current = stop;
    return () => {
      subscription.current = null;
      stop();
    };
  }, [eventId, athleteId, teamId, trongTaiId, deviceToken]);

  const diemHienTai = diemNhap === "" ? 0 : Number(diemNhap);

  // Bàn phím số — tối đa 2 chữ số, mỗi trọng tài chỉ được nhập điểm <= 99.
  const nhanSo = (so: number) => {
    dirty.current = true;
    setDiemNhap((prev) => (prev.length >= 2 ? prev : prev + String(so)));
  };
  const xoaSo = () => {
    dirty.current = true;
    setDiemNhap((prev) => prev.slice(0, -1));
  };

  // Chưa có lượt nào sống (Bàn thư ký chưa đưa ai vào) cũng coi như "chưa
  // bắt đầu" — dùng chung đúng 1 khối hiển thị, không tách riêng trạng
  // thái trống thành 1 giao diện khác.
  const chuaBatDau = !live || live.trangThai === "cho_bat_dau";
  const daKetThuc = live?.trangThai === "da_ket_thuc";

  // Thời gian ĐÃ chạy của lượt hiện tại — y hệt công thức dùng ở
  // DieuHanhQuyenTab.tsx/QuyenCongKhaiScreen.tsx (tính từ
  // capNhatDongHoLuc lúc đang thi, đứng yên lúc tạm dừng/đã kết thúc).
  const daTroiGiay = live
    ? live.trangThai === "dang_thi"
      ? live.thoiGianDaTroiGiay + (serverNow() - live.capNhatDongHoLuc) / 1000
      : live.thoiGianDaTroiGiay
    : 0;
  // Đủ điều kiện gửi điểm: chạy đủ SO_GIAY_TOI_THIEU_TRUOC_KHI_GUI giây
  // HOẶC Bàn thư ký đã bấm kết thúc sớm hơn mốc đó — tránh việc giám
  // định gửi điểm ngay khi vừa mới bắt đầu, chưa kịp xem đủ.
  const duThoiGianDeGui = daKetThuc || daTroiGiay >= SO_GIAY_TOI_THIEU_TRUOC_KHI_GUI;

  // Gộp thêm điều kiện khoá — dùng riêng cho các nút bấm/bàn phím, tách
  // khỏi chuaBatDau vì đây là 2 LÝ DO KHÁC NHAU khiến không nhập được
  // (chưa tới lượt, VS đã chốt xong không cho sửa nữa) — thông báo hiện
  // ra cho mỗi trường hợp cũng khác nhau (xem JSX bên dưới).
  const khongChoNhap = chuaBatDau || locked !== false || !duThoiGianDeGui;

  const submit = () => {
    if (!live || submitting || khongChoNhap || diemNhap === "") return;
    setSubmitting(true);
    setSavedFlash(false);
    const diemLucGui = diemHienTai;
    upsertQuyenJudgeScore({
      courtId: live.courtId,
      orderId: live.orderId,
      replayOf: live.replayOf,
      eventId: live.eventId,
      athleteId: live.athleteId,
      teamId: live.teamId,
      giamKhaoId: trongTaiId,
      tenGiamKhao: tenTrongTai,
      diem: diemLucGui,
      chiTietJson: null,
    }, deviceToken)
      .then((saved) => {
        dirty.current = false;
        setExisting(saved);
        void subscription.current?.refresh();
        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 2000);
      })
      .catch((err) => {
        // Phản hồi của lượt đã đóng không được tác động đến lượt mới.
        if (!subscription.current) return;
        setSavedFlash(false);
        // Đọc lại phiếu, không tự gửi lại nếu chưa nhận được xác nhận.
        void subscription.current.refresh();
        if (err instanceof Error && err.message.includes("đã bị Bàn thư ký khoá")) {
          setLocked(true);
          window.alert(err.message);
          return;
        }
        if (err instanceof Error && /^(Thiết bị này|Bạn chưa được xếp)/.test(err.message)) {
          window.alert(err.message);
          return;
        }
        if (err instanceof Error && err.message.startsWith("Lượt thi ")) {
          void ensureJoinedCourt(live.courtId, true).catch(() => {});
          window.alert(err.message);
          return;
        }
        window.alert(
          `Chưa xác nhận được điểm ${diemLucGui}. Kiểm tra kết nối và lượt thi trước khi gửi lại.`,
        );
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <div className={styles.scoreWrap}>
      <div className={styles.performerCard}>
        <AthleteAvatar
          name={live?.performerLabel ?? "—"}
          photoUrl={live?.photoUrl ?? null}
          fallbackUrl={defaultPortrait(
            live?.gioiTinh,
            live?.athleteId ? `/api/portraits/athletes/${live.athleteId}` : undefined,
          )}
          size={72}
        />
        <div className={styles.performerInfo}>
          <div className={styles.matchMeta}>
            {eventTen}
            {nhomTuoiLabel ? ` - ${nhomTuoiLabel}` : ""}
          </div>
          {soLuongThamGia && (
            <div className={styles.soLuongThamGia}>
              {soLuongThamGia.laDongDoi
                ? `${soLuongThamGia.soLuong} team`
                : `${soLuongThamGia.soLuong} VĐV`}{" "}
              trong nội dung này
            </div>
          )}
          <div className={styles.performerName}>{live?.performerLabel ?? "—"}</div>
          <div className={styles.performerSub}>{live?.performerSub ?? ""}</div>
          {live?.thanhVien && live.thanhVien.length > 0 && (
            <div className={styles.thanhVien}>
              {live.thanhVien.map((t) => t.hoTen).join(" - ")}
            </div>
          )}
        </div>
      </div>

      {live && locked === null ? (
        <div className={styles.waitingNotice}>Đang đồng bộ trạng thái chấm điểm…</div>
      ) : locked ? (
        <div className={styles.lockedNotice}>
          <Lock size={22} />
          <strong>Điểm đã bị khoá</strong>
          <span>Bàn thư ký đã chốt điểm — không thể gửi/sửa thêm.</span>
        </div>
      ) : !chuaBatDau && !duThoiGianDeGui ? (
        <div className={styles.waitingNotice}>
          <Clock size={22} />
          <strong>Chờ đủ {SO_GIAY_TOI_THIEU_TRUOC_KHI_GUI} giây mới gửi được điểm</strong>
          <span>
            Còn {Math.max(0, Math.ceil(SO_GIAY_TOI_THIEU_TRUOC_KHI_GUI - daTroiGiay))} giây —
            hoặc đợi Bàn thư ký bấm kết thúc.
          </span>
        </div>
      ) : (
        <div className={styles.scoreDisplay}>
          <span className={styles.scoreDisplayLabel}>Điểm hiện tại</span>
          <span className={styles.scoreDisplayNum}>{diemNhap || "–"}</span>
        </div>
      )}

      <div className={styles.keypadGrid}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((so) => (
          <button
            key={so}
            type="button"
            className={styles.keypadBtn}
            disabled={khongChoNhap || submitting || diemNhap.length >= 2}
            onClick={() => nhanSo(so)}
          >
            {so}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.keypadBtn} ${styles.keypadBtnZero}`}
          disabled={khongChoNhap || submitting || diemNhap.length >= 2}
          onClick={() => nhanSo(0)}
        >
          0
        </button>
        <button
          type="button"
          className={styles.keypadBtnXoa}
          disabled={khongChoNhap || submitting || diemNhap === ""}
          onClick={xoaSo}
          aria-label="Xoá số vừa nhập"
        >
          Xóa
        </button>
      </div>

      <button
        className={styles.btnPrimaryBig}
        disabled={khongChoNhap || submitting || diemNhap === ""}
        onClick={submit}
      >
        <Check size={18} /> {submitting ? "Đang gửi..." : "Gửi điểm"}
      </button>

      {existing && !locked && (
        <p className={styles.savedNote}>
          Đã gửi lúc {new Date(existing.capNhatLuc).toLocaleTimeString("vi-VN")} — gửi lại sẽ
          ghi đè điểm cũ.
        </p>
      )}

      {savedFlash && <div className={styles.flashSuccess}>✓ Đã gửi điểm thành công</div>}
    </div>
  );
}

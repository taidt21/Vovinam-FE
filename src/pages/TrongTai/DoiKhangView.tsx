/** @format */

import { useEffect, useState, type PointerEvent, type MouseEvent } from "react";
import {
  conNhanPhieuBoSung,
  tinhThoiGianConLai,
  tinhNhanThoiGianTran,
  formatMmSs,
} from "../../lib/realtime/liveMatchStore";
import {
  pressLight,
  subscribeConsensus,
  subscribeRejected,
  type ConsensusEvent,
} from "../../lib/realtime/pressLightClient";
import { useClockTick } from "../../lib/realtime/useClockTick";
import type { LiveMatchState } from "../../types/live";
import type { Identity } from "./TrongTai";
import styles from "./TrongTai.module.scss";

export default function DoiKhangView({
  identity,
  live,
}: {
  identity: Identity;
  live: LiveMatchState | null;
}) {
  const { trongTaiId, courtId, deviceToken } = identity;
  const [flash, setFlash] = useState<ConsensusEvent | null>(null);
  const [rejectMsg, setRejectMsg] = useState<string | null>(null);
  const [pressingKey, setPressingKey] = useState<string | null>(null);

  useEffect(() => {
    // Thông báo sửa điểm có thể đến ngay sau thông báo ghi điểm, phải hiện đủ 2 giây.
    let t: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeConsensus(courtId, (e) => {
      setFlash(e);
      clearTimeout(t);
      t = setTimeout(() => setFlash(null), 2000);
    });
    return () => {
      unsubscribe();
      clearTimeout(t);
    };
  }, [courtId]);

  useEffect(() => {
    return subscribeRejected((msg) => {
      setRejectMsg(msg);
      setTimeout(() => setRejectMsg(null), 3000);
    });
  }, []);

  // Khóa nút đúng lúc hết giờ hoặc hết cửa sổ đồng thuận.
  useClockTick(() =>
    live
      ? `${tinhThoiGianConLai(live)}/${conNhanPhieuBoSung(live, "do")}/${conNhanPhieuBoSung(live, "xanh")}`
      : "",
  );

  const dangThi = live?.trangThai === "dang_thi";
  const remaining = live ? tinhThoiGianConLai(live) : 0;
  const hetGio = dangThi && remaining <= 0;
  const dangCham = dangThi && !hetGio && !!live?.pressSessionId;
  // Tạm dừng hoặc hết giờ thì khóa ngay. Đòn vừa làm trận tự kết thúc thì giữ nút đến hết cửa sổ.
  const coTheBamDen = (mau: "do" | "xanh") =>
    dangCham || (!!live && conNhanPhieuBoSung(live, mau));

  const handlePress = (mau: "do" | "xanh", diem: 1 | 2) => {
    if (!live || live.courtId !== courtId || !coTheBamDen(mau)) return;
    const key = `${mau}${diem}`;
    setPressingKey(key);
    setTimeout(() => setPressingKey(null), 200);
    pressLight(
      live,
      trongTaiId,
      mau,
      diem,
      tinhNhanThoiGianTran(live),
      deviceToken,
    );
  };

  // Nhận ngay lúc chạm, không chờ nhấc ngón tay. Sự kiện click chỉ dùng cho bàn phím (detail = 0),
  // nếu không mỗi lần chạm sẽ thành hai phiếu.
  const pressProps = (mau: "do" | "xanh", diem: 1 | 2) => ({
    disabled: !coTheBamDen(mau),
    onPointerDown: (e: PointerEvent) => {
      if (e.button === 0) handlePress(mau, diem);
    },
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) handlePress(mau, diem);
    },
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  });

  // Dòng trạng thái ngắn gọn hiện trong dải thông tin — thay thế đủ 3
  // ghi chú dài trước đây (không đủ chỗ trong dải mỏng của layout mới).
  let trangThaiNgan = "";
  if (!live) trangThaiNgan = "Chưa có trận";
  else if (live.trangThai === "y_te")
    trangThaiNgan = `Y tế can thiệp — ${live.dangGoiYTe === "do" ? "ĐỎ" : "XANH"}`;
  else if (hetGio) trangThaiNgan = "Hết giờ — chờ hiệp mới";
  else if (!dangThi) trangThaiNgan = "Chưa thi / tạm dừng";
  else if (!live.pressSessionId) trangThaiNgan = "Đang chờ đồng bộ phiên chấm";

  return (
    // Luôn ép giao diện ngang, kiểu tay cầm game — bất kể máy đang dọc
    // hay ngang. Chỉ xoay bằng CSS khi máy THẬT SỰ đang ở chế độ DỌC
    // (xem @media (orientation: portrait) trong file scss) — máy đã tự
    // xoay ngang sẵn thì để nguyên, KHÔNG xoay chồng thêm lần nữa. Thử
    // qua thực tế: xoay chồng 2 lần (máy tự xoay + CSS xoay thêm) làm
    // vỡ hẳn layout, dồn cục vào 1 góc — đây là lý do bắt buộc phải có
    // điều kiện portrait, không được xoay vô điều kiện.
    <div className={styles.doiKhangRotWrap}>
      <div className={styles.doiKhangInner}>
        <div className={styles.doiKhangInfoStrip}>
          <span className={styles.doiKhangInfoNames}>
            {live ? `${live.tenDo} vs ${live.tenXanh}` : "Chờ Bàn thư ký"}
            {live && ` — Hiệp ${live.hiepHienTai}/${live.tongSoHiep}`}
          </span>
          {trangThaiNgan && (
            <span className={styles.doiKhangInfoWarn}>{trangThaiNgan}</span>
          )}
          <span className={styles.doiKhangInfoClock}>
            {live ? formatMmSs(remaining) : "00:00"}
          </span>
        </div>

        <div className={styles.doiKhangMainArea}>
          <div className={styles.doiKhangSideCol}>
            <button
              className={`${styles.doiKhangBtnDo} ${styles.doiKhangBtn1} ${pressingKey === "do1" ? styles.pressing : ""}`}
              {...pressProps("do", 1)}>
              ĐỎ +1
            </button>
            <button
              className={`${styles.doiKhangBtnDo} ${styles.doiKhangBtn2} ${pressingKey === "do2" ? styles.pressing : ""}`}
              {...pressProps("do", 2)}>
              ĐỎ +2
            </button>
          </div>
          <div className={styles.doiKhangSideCol}>
            <button
              className={`${styles.doiKhangBtnXanh} ${styles.doiKhangBtn1} ${pressingKey === "xanh1" ? styles.pressing : ""}`}
              {...pressProps("xanh", 1)}>
              XANH +1
            </button>
            <button
              className={`${styles.doiKhangBtnXanh} ${styles.doiKhangBtn2} ${pressingKey === "xanh2" ? styles.pressing : ""}`}
              {...pressProps("xanh", 2)}>
              XANH +2
            </button>
          </div>
        </div>
      </div>

      {flash && (
        <div className={flash.mau === "do" ? styles.flashDo : styles.flashXanh}>
          {flash.mau === "do" ? "ĐỎ" : "XANH"}{" "}
          {flash.diemCu === undefined
            ? `+${flash.diem} — đã ghi điểm (${flash.soLuong}/5 đồng thuận)`
            : `sửa +${flash.diemCu} thành +${flash.diem} (${flash.soLuong}/5 phiếu)`}
        </div>
      )}
      {rejectMsg && <div className={styles.rejectToast}>{rejectMsg}</div>}
    </div>
  );
}

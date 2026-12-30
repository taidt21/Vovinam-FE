/** @format */

import { useEffect } from "react";
import type { LiveMatchState } from "../../../../types";
import {
  formatMmSs,
  subscribeRoundTimeUp,
  tinhThoiGianConLai,
  tinhYTeConLai,
} from "../../../../lib/realtime/liveMatchStore";
import { serverNow } from "../../../../lib/realtime/serverClock";
import { useClockTick } from "../../../../lib/realtime/useClockTick";
import { playBellSound } from "../../../../lib/audio/matchBell";
import type { CombatScore } from "./useCombatScore";

export function useCombatClock(
  live: LiveMatchState | null,
  choPhepHiepPhu: boolean,
  patch: CombatScore["patch"],
) {
  const deadline = Math.max(live?.donVuaGhi?.do ?? 0, live?.donVuaGhi?.xanh ?? 0);
  const waitSeconds = () => Math.max(0, Math.ceil((deadline - serverNow()) / 1000));
  useClockTick(() => (live ? `${tinhThoiGianConLai(live)}/${tinhYTeConLai(live)}/${waitSeconds()}` : ""));

  const remaining = live ? tinhThoiGianConLai(live) : 0;
  const dangChay = live?.trangThai === "dang_thi";
  const dangNghi = live?.trangThai === "nghi_giua_hiep";
  // Gọi y tế cần cho phép bấm cả lúc ĐANG TẠM DỪNG (tam_dung) — chấn
  // thương có thể lộ rõ ra cả lúc BTK đã tạm dừng vì lý do khác, không
  // chỉ lúc đồng hồ đang chạy (dangChay).
  //
  // CỐ TÌNH KHÔNG thêm "nghi_giua_hiep" (nghỉ giữa hiệp) vào đây — dù
  // nghe có vẻ hợp lý tương tự, nhưng sẽ phát sinh lỗi khác: xử lý y tế
  // xong (vdvOnTiepTuc/huyGoiYTe) luôn đưa trangThai về "tam_dung", nút
  // hiện ra sẽ là "Tiếp tục" (tiepTuc() -> "dang_thi" mà KHÔNG tăng
  // hiepHienTai) thay vì đúng ra phải là "Bắt đầu hiệp {n+1}"
  // (batDauHiep() -> có tăng hiepHienTai) — kết quả là quay lại nhầm
  // đúng hiệp CŨ thay vì bắt đầu hiệp MỚI. Muốn hỗ trợ đúng cả trường
  // hợp này cần thêm cơ chế nhớ "trạng thái trước khi gọi y tế" để
  // khôi phục đúng lại, không đơn giản chỉ thêm điều kiện là đủ.
  const coTheGoiYTe = dangChay || live?.trangThai === "tam_dung";
  const laHiepCuoi = live ? live.hiepHienTai >= live.tongSoHiep : false;
  // Hiệp phụ (điểm vàng) = hiepHienTai vượt qua tongSoHiep — đúng quy ước
  // đã có sẵn trong comment của type LiveMatchState từ trước, không phải
  // mình tự đặt ra.
  const dangHiepPhu = live ? live.hiepHienTai > live.tongSoHiep : false;
  const hetGio = remaining <= 0 && (dangChay || dangNghi);

  const batDauHiep = () => {
    if (!live) return;
    playBellSound();
    patch({
      trangThai: "dang_thi",
      hiepHienTai: live.hiepHienTai + 1,
      // Cảnh cáo TRONG HIỆP reset về 0 mỗi khi 1 hiệp mới THẬT SỰ bắt
      // đầu — khác hẳn soCanhCaoDo/Xanh (cả trận), field đó không đụng
      // tới ở đây, giữ nguyên xuyên suốt các hiệp.
      soCanhCaoHiepDo: 0,
      soCanhCaoHiepXanh: 0,
      // Y hệt cơ chế cảnh cáo — số lần gọi y tế TRONG hiệp cũng reset,
      // số lần CẢ TRẬN thì không đụng tới.
      soLanYTeHiepDo: 0,
      soLanYTeHiepXanh: 0,
    } as Partial<LiveMatchState>);
  };
  // Chỉ gửi trạng thái muốn chuyển. Thời gian còn lại do máy chủ tính tại lúc nhận lệnh.
  const tamDung = () => patch({ trangThai: "tam_dung" });
  const tiepTuc = () => patch({ trangThai: "dang_thi" });
  // Thư ký bấm kết thúc hiệp sớm. Hết giờ thật thì máy chủ tự kết thúc hiệp.
  const ketThucHiep = () => {
    if (!live) return;
    const conLai = tinhThoiGianConLai(live);
    if (
      conLai > 0 &&
      !window.confirm(`Hiệp ${live.hiepHienTai} còn ${formatMmSs(conLai)}. Kết thúc hiệp ngay bây giờ?`)
    )
      return;
    // Hoà đúng lúc hết giờ hiệp cuối, CHƯA từng vào hiệp phụ, và giải cho
    // phép -> xử như hiệp thường (qua nghỉ giữa hiệp) thay vì dừng hẳn,
    // để "Bắt đầu hiệp {n+1}" bên dưới tự nhiên trở thành hiệp phụ (đúng
    // n+1 lúc này > tongSoHiep). Đã ở hiệp phụ rồi mà vẫn hoà thì KHÔNG
    // lặp thêm hiệp phụ nữa — dừng hẳn như hiệp cuối bình thường, để BTK
    // tự chọn theo bốc thăm/cân hạng cân.
    const vaoHiepPhu =
      laHiepCuoi &&
      !dangHiepPhu &&
      choPhepHiepPhu &&
      live.diemChinhThucDo === live.diemChinhThucXanh;
    patch(
      laHiepCuoi && !vaoHiepPhu
        ? { trangThai: "tam_dung", hetHiepLuc: serverNow() }
        : { trangThai: "nghi_giua_hiep", hetHiepLuc: serverNow() },
    );
  };

  // Hết giờ hiệp và hết 60 giây y tế do máy chủ xử lý (CombatClock.cs), kể cả khi
  // trang này bị đóng hoặc bị trình duyệt làm chậm. Trang này chỉ reo chuông theo
  // tín hiệu một lần của máy chủ, nên nối lại hoặc đổi tab không làm chuông reo nhầm.
  const courtId = live?.courtId;
  const matchId = live?.matchId;
  useEffect(() => {
    if (!courtId || !matchId) return;
    return subscribeRoundTimeUp((court, match) => {
      if (court === courtId && match === matchId) playBellSound();
    });
  }, [courtId, matchId]);

  // Thắng cách biệt 10 điểm và điểm vàng do máy chủ xử (MatchHub.ApplyScoreWin), kể cả khi
  // thư ký cộng điểm tay. Trang này chỉ hiển thị trạng thái máy chủ gửi về.
  const dangYTe = live?.trangThai === "y_te";
  const yTeConLaiGiay = live ? tinhYTeConLai(live) : 0;
  const yTeHetGio = dangYTe && yTeConLaiGiay <= 0;

  return {
    choPhieuGiay: waitSeconds(),
    remaining,
    dangChay,
    dangNghi,
    coTheGoiYTe,
    laHiepCuoi,
    dangHiepPhu,
    hetGio,
    dangYTe,
    yTeConLaiGiay,
    yTeHetGio,
    batDauHiep,
    tamDung,
    tiepTuc,
    ketThucHiep,
  };
}

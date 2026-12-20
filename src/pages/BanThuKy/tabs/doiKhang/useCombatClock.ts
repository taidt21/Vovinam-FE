/** @format */

import { useEffect, useRef, useState } from "react";
import type { LiveMatchState } from "../../../../types";
import { tinhThoiGianConLai } from "../../../../lib/realtime/liveMatchStore";
import { serverNow } from "../../../../lib/realtime/serverClock";
import { playBellSound } from "../../../../lib/audio/matchBell";
import type { CombatScore } from "./useCombatScore";

export function useCombatClock(
  live: LiveMatchState | null,
  choPhepHiepPhu: boolean,
  patch: CombatScore["patch"],
) {
  const [, setTick] = useState(0);
  const diemVangBaseline = useRef<{ do: number; xanh: number } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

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
      thoiGianConLaiGiay: live.thoiGianHiepGiay,
      capNhatDongHoLuc: serverNow(),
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
  const tamDung = () =>
    patch({ trangThai: "tam_dung", thoiGianConLaiGiay: remaining });
  const tiepTuc = () =>
    patch({ trangThai: "dang_thi", capNhatDongHoLuc: serverNow() });
  const ketThucHiep = () => {
    if (!live) return;
    // Chỉ reo chuông khi hết thời gian thực sự. BTK có thể kết thúc hiệp sớm.
    if (hetGio) playBellSound();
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
        ? { trangThai: "tam_dung", thoiGianConLaiGiay: 0, hetHiepLuc: Date.now() }
        : {
            trangThai: "nghi_giua_hiep",
            thoiGianConLaiGiay: live.thoiGianNghiGiay,
            capNhatDongHoLuc: serverNow(),
            hetHiepLuc: Date.now(),
          },
    );
  };

  // Tự động lúc hết giờ, đỡ phải bấm tay:
  // 1. Hết giờ 1 hiệp (chưa phải hiệp cuối) -> tự chuyển nghỉ/hiệp kế
  //    tiếp, thuần cơ học, không đụng gì tới ai thắng ai thua.
  // 2. Hết giờ hiệp CUỐI (kể cả hiệp phụ), điểm KHÔNG hoà -> chỉ tự chọn
  //    màu thắng (đỡ bước bấm Đỏ/Xanh thắng) rồi DỪNG LẠI ở đúng màn
  //    hình "Đã có người thắng" như lúc chọn tay — vẫn cần bấm "Xác
  //    nhận, qua trận tiếp theo" mới thật sự qua trận khác.
  // 3. Điểm hoà -> không tự chọn gì. Nếu giải cho phép hiệp phụ và CHƯA
  //    từng vào hiệp phụ, ketThucHiep() tự chuyển sang nghỉ giữa
  //    hiệp thay vì dừng hẳn (xem logic trong đó). Đã ở hiệp phụ mà vẫn
  //    hoà, hoặc giải không cho phép hiệp phụ -> dừng hẳn, để BTK tự bấm
  //    "Kết thúc trận" chọn tay (bốc thăm/cân hạng cân).
  useEffect(() => {
    const cur = live;
    if (!cur || !hetGio || !dangChay) return;
    if (!laHiepCuoi) {
      ketThucHiep();
      return;
    }
    if (cur.diemChinhThucDo === cur.diemChinhThucXanh) {
      ketThucHiep();
      return;
    }
    const winner = cur.diemChinhThucDo > cur.diemChinhThucXanh ? "do" : "xanh";
    playBellSound();
    patch({
      trangThai: "da_ket_thuc",
      nguoiThang: winner,
      lyDoKetThuc: dangHiepPhu ? "diem_vang" : "thang_diem",
      hetHiepLuc: Date.now(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hetGio, dangChay, laHiepCuoi, live?.diemChinhThucDo, live?.diemChinhThucXanh]);

  // Cách biệt đủ 10 điểm -> xử thắng ngay lập tức, không cần chờ hết
  // giờ hiệp.
  //
  // CHỈ áp dụng lúc ĐANG THI (dangChay) — KHÔNG áp dụng khi đã tạm dừng
  // hay đã kết thúc. Lý do: nếu áp dụng cả lúc tạm dừng, sẽ tạo vòng
  // lặp vô hạn với nút "Bấm nhầm, chọn lại" (huyKetThuc) — nút đó chỉ
  // chuyển trangThai về "tam_dung", KHÔNG đụng gì tới điểm số. Nếu vẫn
  // áp dụng lúc tạm dừng, effect này sẽ thấy điểm vẫn cách biệt ≥10
  // ngay lập tức và tự kết thúc lại y hệt, khiến người dùng bấm "chọn
  // lại" mà màn hình cứ nháy liên tục, không có gì thay đổi được (lỗi
  // đã gặp thực tế, xác nhận qua ảnh chụp màn hình).
  //
  // Điều chỉnh tay lúc TẠM DỪNG (nút +/-) vẫn được xử lý riêng, ngay
  // trong hàm adjustScore — xem đúng chỗ đó, không cần effect này lo.
  //
  // Dùng >= (không phải ==) vì 1 lượt ghi điểm có thể nhảy thẳng qua
  // mốc 10 (VD đang cách 8, ghi thêm +3 thành 11).
  useEffect(() => {
    const cur = live;
    if (!cur || !dangChay) return;
    const chenhLech = Math.abs(cur.diemChinhThucDo - cur.diemChinhThucXanh);
    if (chenhLech < 10) return;
    const benThang = cur.diemChinhThucDo > cur.diemChinhThucXanh ? "do" : "xanh";
    patch({
      trangThai: "da_ket_thuc",
      nguoiThang: benThang,
      lyDoKetThuc: "cach_biet_10_diem",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.diemChinhThucDo, live?.diemChinhThucXanh, dangChay]);

  // Y tế can thiệp — đếm ngược 60s kể từ yTeBatDauLuc, tính lại mỗi giây
  // nhờ "tick" (state đếm giây ở trên đã có sẵn, dùng chung luôn — xem
  // đúng chỗ khai báo useState(0) phía trên cho đồng hồ chính) buộc
  // component re-render để giá trị này luôn cập nhật đúng, không bị kẹt
  // lại mốc cũ.
  const dangYTe = live?.trangThai === "y_te";
  const yTeConLaiGiay = dangYTe
    ? Math.max(0, 60 - (serverNow() - live.yTeBatDauLuc) / 1000)
    : 0;
  const yTeHetGio = dangYTe && yTeConLaiGiay <= 0;

  // Hết 60s mà BTK chưa bấm "VĐV đã ổn" hay "Gọi nhầm, huỷ" -> tự xử
  // thua đúng bên vừa được gọi y tế (không kịp trở lại sân thi đấu).
  useEffect(() => {
    const cur = live;
    if (!cur || !yTeHetGio || !cur.dangGoiYTe) return;
    const benThua = cur.dangGoiYTe;
    const benThang = benThua === "do" ? "xanh" : "do";
    patch({
      trangThai: "da_ket_thuc",
      dangGoiYTe: null,
      nguoiThang: benThang,
      lyDoKetThuc: "khong_tro_lai_sau_y_te",
    } as Partial<LiveMatchState>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yTeHetGio]);

  // Điểm vàng — ghi nhớ điểm số NGAY LÚC hiệp phụ bắt đầu, để biết chính
  // xác bên nào ghi điểm ĐẦU TIÊN trong hiệp phụ (không phải tổng điểm
  // cả trận, chỉ tính từ đây trở đi).
  useEffect(() => {
    if (!dangHiepPhu) {
      diemVangBaseline.current = null;
      return;
    }
    const cur = live;
    if (diemVangBaseline.current === null && cur) {
      diemVangBaseline.current = {
        do: cur.diemChinhThucDo,
        xanh: cur.diemChinhThucXanh,
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dangHiepPhu]);

  // Ai ghi điểm trước trong hiệp phụ thắng ngay — không đợi hết giờ hiệp
  // phụ. Dừng ở màn hình "Đã có người thắng" như mọi trường hợp khác,
  // vẫn cần bấm "Xác nhận, qua trận tiếp theo" mới thật sự qua trận sau.
  useEffect(() => {
    const cur = live;
    if (!cur || !dangHiepPhu || !dangChay || !diemVangBaseline.current) return;
    if (cur.diemChinhThucDo > diemVangBaseline.current.do) {
      patch({
        trangThai: "da_ket_thuc",
        nguoiThang: "do",
        lyDoKetThuc: "diem_vang",
      });
    } else if (cur.diemChinhThucXanh > diemVangBaseline.current.xanh) {
      patch({
        trangThai: "da_ket_thuc",
        nguoiThang: "xanh",
        lyDoKetThuc: "diem_vang",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dangHiepPhu, dangChay, live?.diemChinhThucDo, live?.diemChinhThucXanh]);

  return {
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

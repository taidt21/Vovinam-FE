/** @format */

import { useEffect, useRef, useState } from "react";
import { useCourts } from "../../../lib/utils/useCourts";
import { getGanSan } from "../../../lib/api/adminAuth";
import { getMatchSnapshot } from "../../../lib/realtime/liveMatchStore";
import { getQuyenSnapshot } from "../../../lib/realtime/liveQuyenStore";
import {
  getActiveMode,
  subscribeActiveMode,
  publishActiveMode,
} from "../../../lib/realtime/activeModeStore";
import {
  getCourtResting,
  subscribeCourtResting,
} from "../../../lib/realtime/courtRestingStore";
import {
  subscribeConnectionState,
  isReady,
} from "../../../lib/realtime/matchHubConnection";
import {
  getEventSummarySnapshot,
  subscribeEventSummary,
} from "../../../lib/realtime/eventSummaryStore";
import type { EventSummaryState } from "../../../types/eventSummary";

// Admin không có sân riêng nên phải tự chọn. Nhớ theo từng tab để tải lại trang vẫn đúng sân,
// và hai tab điều hành hai sân không đè lên nhau.
const CHOSEN_COURT_KEY = "vovinam:ban-thu-ky:san";
function readChosenCourt(): string {
  try {
    return sessionStorage.getItem(CHOSEN_COURT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function useActiveCourt() {
  const { courts, loadingCourts } = useCourts();
  const ganSan = getGanSan();
  const [currentCourtId, setCourt] = useState(ganSan ?? readChosenCourt());
  const setCurrentCourtId = (courtId: string) => {
    setCourt(courtId);
    try {
      sessionStorage.setItem(CHOSEN_COURT_KEY, courtId);
    } catch {
      // Vẫn dùng được trong lần mở trang này.
    }
  };
  const selectedCourt = useRef(currentCourtId);
  const failedAutoOpen = useRef<string | null>(null);
  const failedQuyen = useRef<string | null>(null);
  useEffect(() => {
    selectedCourt.current = currentCourtId;
    // Đăng ký cả hai handler trước khi snapshot đầu tiên về, cả khi tab lịch
    // chưa được dựng vì còn chờ danh sách trận.
    if (currentCourtId) {
      getMatchSnapshot(currentCourtId);
      getQuyenSnapshot(currentCourtId);
    }
    failedAutoOpen.current = null;
  }, [currentCourtId]);

  const [dangNghiDoiKhang, setDangNghiDoiKhang] = useState(false);
  const [dangNghiQuyen, setDangNghiQuyen] = useState(false);
  const [eventSummary, setEventSummary] = useState<EventSummaryState | null>(
    () => (currentCourtId ? getEventSummarySnapshot(currentCourtId) : null),
  );

  useEffect(() => {
    if (!currentCourtId) return;
    setDangNghiDoiKhang(getCourtResting(currentCourtId, "doi_khang"));
    return subscribeCourtResting(
      currentCourtId,
      "doi_khang",
      setDangNghiDoiKhang,
    );
  }, [currentCourtId]);

  useEffect(() => {
    if (!currentCourtId) return;
    setDangNghiQuyen(getCourtResting(currentCourtId, "quyen"));
    return subscribeCourtResting(currentCourtId, "quyen", setDangNghiQuyen);
  }, [currentCourtId]);

  useEffect(() => {
    if (!currentCourtId) {
      setEventSummary(null);
      return;
    }
    setEventSummary(getEventSummarySnapshot(currentCourtId));
    return subscribeEventSummary(currentCourtId, setEventSummary);
  }, [currentCourtId]);

  const [readyCourt, setReadyCourt] = useState("");
  const courtReady = !!currentCourtId && readyCourt === currentCourtId;
  useEffect(() => {
    if (!currentCourtId) return;
    return subscribeConnectionState(ready => {
      setReadyCourt(ready ? currentCourtId : "");
      if (ready) {
        failedAutoOpen.current = null;
        failedQuyen.current = null;
      }
    }, currentCourtId);
  }, [currentCourtId]);

  useEffect(() => {
    // Thư ký luôn khóa đúng sân được gán. Không tự rơi về Sân 1.
    if (ganSan) {
      if (currentCourtId !== ganSan) setCourt(ganSan);
      return;
    }
    if (courts.length === 0) return;
    if (courts.length === 1) setCourt(courts[0].id);
    else if (currentCourtId && !courts.some((c) => c.id === currentCourtId)) setCourt("");
  }, [courts, currentCourtId, ganSan]);

  // Theo dõi CỤC BỘ chế độ vừa xác nhận cho sân hiện tại — để lần gọi kế
  // tiếp (VD: bấm tab rồi effect tự động gán trận/lượt chạy ngay sau đó)
  // không hỏi lại cho ĐÚNG chế độ vừa mới xác nhận, tránh hỏi 2 lần cho
  // cùng 1 hành động. Đồng bộ lại mỗi khi đổi sân đang thao tác.
  const [activeModeLocal, setActiveModeLocal] = useState<
    "doi_khang" | "quyen" | null
  >(() => getActiveMode(currentCourtId));
  useEffect(() => {
    if (!currentCourtId) return;
    setActiveModeLocal(getActiveMode(currentCourtId));
    return subscribeActiveMode(currentCourtId, setActiveModeLocal);
  }, [currentCourtId]);

  // Dùng chung cho mọi cách BTK có thể chuyển 1 sân sang đối kháng/quyền —
  // bấm tab, hoặc bấm Bắt đầu thẳng từ lịch thi đấu.
  //
  // CHẶN HẲN việc chuyển tab nếu sân đang có lượt SỐNG của loại kia —
  // KHÔNG tự hỏi rồi tự gỡ hộ như bản trước đó nữa (rủi ro bấm nhầm
  // "Đồng ý" làm mất lượt kia oan uổng). BTK phải TỰ chủ động bấm "Bỏ,
  // cho sân nghỉ" ngay tại đúng tab loại kia trước — hoặc lượt đó tự
  // hết (không còn gì để xét), lúc đó lượt sống mới về null, hàm này
  // mới cho qua.
  const chuyenActiveMode = (courtId: string, mode: "doi_khang" | "quyen") => {
    if (!courtId || !isReady(courtId)) {
      window.alert("Đang đồng bộ sân. Hãy chờ trước khi đổi chế độ.");
      return false;
    }
    // Đã đúng chế độ này rồi (vừa xác nhận/không có gì cần hỏi ngay
    // trước đó) — không hỏi lại.
    if (activeModeLocal === mode) return true;
    const coLuotKiaDangSong =
      mode === "doi_khang"
        ? getQuyenSnapshot(courtId) !== null
        : getMatchSnapshot(courtId) !== null;
    if (coLuotKiaDangSong) {
      const loaiKia = mode === "doi_khang" ? "quyền" : "đối kháng";
      const loaiMoi = mode === "doi_khang" ? "đối kháng" : "quyền";
      const tenSan = courts.find((c) => c.id === courtId)?.ten ?? "";
      window.alert(
        `${tenSan} đang còn lượt ${loaiKia} chưa xong. Bấm "Bỏ, cho sân nghỉ" ngay tại tab Điều hành ${loaiKia}, hoặc đợi lượt đó tự kết thúc, rồi mới chuyển sang ${loaiMoi} được.`,
      );
      return false;
    }
    publishActiveMode(courtId, mode);
    setActiveModeLocal(mode);
    return true;
  };

  return {
    courts,
    loadingCourts,
    ganSan,
    currentCourtId,
    setCurrentCourtId,
    selectedCourt,
    dangNghiDoiKhang,
    dangNghiQuyen,
    eventSummary,
    courtReady,
    failedAutoOpen,
    failedQuyen,
    chuyenActiveMode,
  };
}

export type ActiveCourt = ReturnType<typeof useActiveCourt>;
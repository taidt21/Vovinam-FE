/** @format */

import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveQuyenState } from "../../../types/liveQuyen";
import { serverNow } from "../../../lib/realtime/serverClock";
import { getMatchSnapshot, hubMessage } from "../../../lib/realtime/liveMatchStore";
import {
  getQuyenSnapshot,
  publishQuyenState,
  subscribeQuyenState,
} from "../../../lib/realtime/liveQuyenStore";
import { isReady } from "../../../lib/realtime/matchHubConnection";
import { buildQuyenSchedule, type TabId } from "../helpers";
import type { QuyenItem } from "../types";
import type { CompetitionData } from "./useCompetitionData";
import type { ActiveCourt } from "./useActiveCourt";

export function useQuyenSchedule(
  data: CompetitionData,
  court: ActiveCourt,
  tab: TabId,
  setTab: (tab: TabId) => void,
) {
  const {
    events,
    orders,
    athleteById,
    teamNames,
    athleteGender,
    athletePhoto,
    catalogCurrent,
    scores,
    completed,
    quyenJudgeScores,
    quyenLuotHoanThanh,
  } = data;
  const {
    courts,
    currentCourtId,
    selectedCourt,
    dangNghiQuyen,
    courtReady,
    failedQuyen,
  } = court;

  const openingQuyen = useRef(false);
  const quyenNumbered = useMemo(
    () => buildQuyenSchedule(events, orders, athleteById, teamNames),
    [events, orders, athleteById, teamNames],
  );

  // Đưa 1 lượt quyền vào ĐÚNG khu vực đang thao tác (currentCourtId) —
  // dùng chung đúng bộ chọn sân đã có sẵn cho đối kháng, không cần thêm 1
  // bộ chọn "khu vực quyền" riêng.
  const startQuyenPerformance = async (item: QuyenItem, automatic = false) => {
    if (!currentCourtId || openingQuyen.current) return;
    if (!isReady(currentCourtId)) {
      if (!automatic) window.alert("Đang đồng bộ sân. Hãy chờ trước khi mở lượt quyền.");
      return;
    }
    const previous = getQuyenSnapshot(currentCourtId);
    if (previous && automatic) return;
    if (previous && previous.eventId === item.event.id &&
        previous.athleteId === item.athleteId && previous.teamId === item.teamId) {
      setTab("dieu_hanh_quyen");
      return;
    }
    if (previous && (previous.trangThai !== "cho_bat_dau" || previous.replayOf != null)) {
      window.alert("Sân đang có lượt quyền chưa kết thúc.");
      return;
    }
    if (previous && !window.confirm("Thay lượt đang chờ bằng " + item.label + "?")) return;
    if (getMatchSnapshot(currentCourtId)) {
      if (!automatic) window.alert("Sân đang có trận đối kháng.");
      return;
    }
    const photoUrl = item.athleteId ? athletePhoto(item.athleteId) : null;
    const coGioiHan = item.event.thoiGianBaiGiay != null;
    const order = orders.find(
      (o) =>
        o.eventId === item.event.id &&
        o.athleteId === item.athleteId &&
        o.teamId === item.teamId,
    );
    if (!order) return;
    const state: LiveQuyenState = {
      orderId: order.id,
      courtId: currentCourtId,
      eventId: item.event.id,
      athleteId: item.athleteId,
      teamId: item.teamId,
      eventTen: item.event.tenDayDu,
      performerLabel: item.label,
      performerSub: item.sub,
      photoUrl,
      gioiTinh: athleteGender(item.athleteId),
      thanhVien: item.thanhVien ?? null,
      trangThai: "cho_bat_dau",
      coGioiHan,
      thoiGianGioiHanGiay: item.event.thoiGianBaiGiay ?? null,
      thoiGianDaTroiGiay: 0,
      capNhatDongHoLuc: serverNow(),
      lyDoKetThuc: null,
      capNhatLuc: Date.now(),
    };
    const key = currentCourtId + "/" + order.id;
    if (automatic && failedQuyen.current === key) return;
    openingQuyen.current = true;
    try {
      await publishQuyenState(state, previous);
      failedQuyen.current = null;
      if (selectedCourt.current === currentCourtId) setTab("dieu_hanh_quyen");
    } catch (error) {
      failedQuyen.current = key;
      window.alert(hubMessage(error) ?? "Chưa xác nhận mở lượt quyền. Hãy kiểm tra lịch, kết nối và lượt đang mở trên các sân.");
    } finally {
      openingQuyen.current = false;
    }
  };

  const daHoanThanhQuyen = (item: QuyenItem) =>
    quyenLuotHoanThanh.some(
      (x) =>
        x.eventId === item.event.id &&
        x.athleteId === item.athleteId &&
        x.teamId === item.teamId,
    );

  // Trước đây effect dưới chỉ chạy lại khi 1 trong các dependency liệt kê
  // đổi — mà việc XOÁ state sống (bấm "Xong") tự nó không đổi cái nào
  // trong đó, nên phải đợi tới lần thăm dò 3 giây kế tiếp mới tình cờ
  // chạy lại. Theo dõi thẳng state sống của đúng sân này để chạy lại
  // NGAY khi nó bị xoá, không cần đợi thăm dò.
  const [quyenLiveTick, setQuyenLiveTick] = useState(0);
  useEffect(() => {
    if (!currentCourtId) return;
    return subscribeQuyenState(currentCourtId, () =>
      setQuyenLiveTick((n) => n + 1),
    );
  }, [currentCourtId]);

  useEffect(() => {
    if (!courtReady || !catalogCurrent || !scores.isCurrent || !completed.isCurrent) return;
    if (tab !== "dieu_hanh_quyen" || !currentCourtId || dangNghiQuyen) return;
    if (getQuyenSnapshot(currentCourtId)) return;
    // Cùng lý do như bên đối kháng — trước đây không lọc theo sân, có
    // thể cướp mất lượt thi đang định dành cho sân khác. Cùng cách chia
    // vòng tròn theo N sân.
    const courtIndex = courts.findIndex((c) => c.id === currentCourtId);
    const dungPhanCuaSan = (so: number) =>
      courtIndex < 0 || courts.length === 0
        ? true
        : (so - 1) % courts.length === courtIndex;

    // Cùng logic bên đối kháng: lượt nào đã xong rồi (kể cả thi sớm hơn
    // dự kiến) thì next không lùi lại nhận lượt nhỏ hơn còn chờ trong
    // cùng phần của sân này nữa — đi tiếp lên từ số lớn nhất đã xong.
    const soCaoNhatDaXong = quyenNumbered
      .filter((item) => dungPhanCuaSan(item.so) && daHoanThanhQuyen(item))
      .reduce((max, item) => Math.max(max, item.so), 0);

    const next = quyenNumbered.find(
      (item) =>
        !daHoanThanhQuyen(item) &&
        item.so > soCaoNhatDaXong &&
        dungPhanCuaSan(item.so),
    );
    if (next) void startQuyenPerformance(next, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    tab,
    currentCourtId,
    courtReady,
    dangNghiQuyen,
    quyenNumbered,
    catalogCurrent,
    scores.isCurrent,
    completed.isCurrent,
    quyenJudgeScores,
    quyenLuotHoanThanh,
    quyenLiveTick,
    courts,
  ]);

  const currentQuyenLive = currentCourtId
    ? getQuyenSnapshot(currentCourtId)
    : null;
  const isLastQuyenOfEvent = currentQuyenLive
    ? quyenNumbered
        .filter((item) => item.event.id === currentQuyenLive.eventId)
        .every(
          (item) =>
            (item.athleteId === currentQuyenLive.athleteId &&
              item.teamId === currentQuyenLive.teamId) ||
            daHoanThanhQuyen(item),
        )
    : false;

  return { quyenNumbered, startQuyenPerformance, isLastQuyenOfEvent };
}

import type { LiveQuyenState } from '../../types/liveQuyen';
import { isReady, ensureJoinedCourt, getConnection } from './matchHubConnection';
import { serverNow } from './serverClock';

const cache = new Map<string, LiveQuyenState | null>();
const listenersByCourtId = new Map<string, Set<(state: LiveQuyenState | null) => void>>();

function notify(courtId: string, state: LiveQuyenState | null) {
  cache.set(courtId, state);
  listenersByCourtId.get(courtId)?.forEach((cb) => cb(state));
}

let handlersRegistered = false;
function ensureHandlersRegistered() {
  if (handlersRegistered) return;
  handlersRegistered = true;
  const conn = getConnection();

  conn.on('CourtSnapshot', (courtId: string, snapshot: { quyenState: LiveQuyenState | null }) => {
    notify(courtId, snapshot.quyenState ?? null);
  });
  conn.on('QuyenStateUpdated', (courtId: string, state: LiveQuyenState) => {
    notify(courtId, state);
  });
  conn.on('QuyenStateCleared', (courtId: string) => {
    notify(courtId, null);
  });
}

export function getQuyenSnapshot(courtId: string): LiveQuyenState | null {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  return cache.get(courtId) ?? null;
}

// Phản hồi HTTP và sự kiện SignalR có thể tới khác thứ tự. Chỉ áp
// phản hồi vào lượt còn khớp với trạng thái khi thư ký bấm xác nhận.
export function applyConfirmedQuyenState(previous: LiveQuyenState, next: LiveQuyenState | null): void {
  const current = cache.get(previous.courtId);
  if (current?.eventId === previous.eventId && current.athleteId === previous.athleteId
      && current.teamId === previous.teamId && current.capNhatLuc === previous.capNhatLuc) {
    notify(previous.courtId, next);
  }
}

// Chỉ nhận trạng thái máy chủ đã lưu qua QuyenStateUpdated/QuyenStateCleared.
// Không xếp hàng lệnh của phiên cũ để phát lại khi mạng phục hồi.
async function sendTurnCommand(courtId: string, method: string, payload: unknown) {
  ensureHandlersRegistered();
  if (!isReady(courtId)) throw new Error('Đang đồng bộ sân.');
  try {
    await getConnection().invoke(method, courtId, payload);
  } catch (error) {
    if (isReady(courtId)) await ensureJoinedCourt(courtId, true).catch(() => {});
    throw error;
  }
}

function versionOf(state: LiveQuyenState) {
  const { eventId, athleteId, teamId, orderId, capNhatLuc } = state;
  return { eventId, athleteId, teamId, orderId, capNhatLuc };
}

export function publishQuyenState(state: LiveQuyenState, previous: LiveQuyenState | null) {
  return sendTurnCommand(state.courtId, 'PublishQuyenState', {
    ...state, expected: previous ? versionOf(previous) : null,
  });
}

export function restWaitingQuyen(state: LiveQuyenState) {
  return sendTurnCommand(state.courtId, 'RestWaitingQuyen', versionOf(state));
}

export function subscribeQuyenState(
  courtId: string,
  onChange: (state: LiveQuyenState | null) => void,
): () => void {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  if (!listenersByCourtId.has(courtId)) listenersByCourtId.set(courtId, new Set());
  listenersByCourtId.get(courtId)!.add(onChange);
  return () => {
    listenersByCourtId.get(courtId)?.delete(onChange);
  };
}

// Số giây hiện trên đồng hồ quyền: đếm ngược nếu bài có thời gian, còn lại đếm lên.
export function tinhGiayHienThi(state: LiveQuyenState): number {
  const daTroi = tinhThoiGianDaTroi(state);
  return state.coGioiHan
    ? Math.max(0, Math.ceil((state.thoiGianGioiHanGiay ?? 0) - daTroi))
    : Math.floor(daTroi);
}

export function tinhThoiGianDaTroi(state: LiveQuyenState): number {
  const dangChay = state.trangThai === 'dang_thi';
  if (!dangChay) return state.thoiGianDaTroiGiay;
  const elapsed = Math.max(0, serverNow() - state.capNhatDongHoLuc) / 1000;
  return state.thoiGianDaTroiGiay + elapsed;
}

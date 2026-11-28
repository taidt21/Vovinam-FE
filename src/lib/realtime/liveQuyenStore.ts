import type { LiveQuyenState } from '../../types/liveQuyen';
import { createCourtSnapshotGuard, ensureStarted, ensureJoinedCourt, getConnection } from './matchHubConnection';
import { serverNow } from './serverClock';

const snapshotGuard = createCourtSnapshotGuard();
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
    if (snapshotGuard.accepts(courtId)) {
      notify(courtId, snapshot.quyenState ?? null);
    }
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
    snapshotGuard.changed(previous.courtId);
    notify(previous.courtId, next);
  }
}

export function publishQuyenState(state: LiveQuyenState): void {
  ensureHandlersRegistered();
  const finishWrite = snapshotGuard.begin(state.courtId);
  notify(state.courtId, state);
  ensureStarted()
    .then((conn) => conn.invoke('PublishQuyenState', state.courtId, state))
    .then(finishWrite, () => {
      finishWrite();
      void ensureJoinedCourt(state.courtId, true).catch(() => {});
    });
}

export function clearQuyenState(courtId: string): void {
  ensureHandlersRegistered();
  const finishWrite = snapshotGuard.begin(courtId);
  notify(courtId, null);
  ensureStarted()
    .then((conn) => conn.invoke('ClearQuyenState', courtId))
    .then(finishWrite, () => {
      finishWrite();
      void ensureJoinedCourt(courtId, true).catch(() => {});
    });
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

export function tinhThoiGianDaTroi(state: LiveQuyenState): number {
  const dangChay = state.trangThai === 'dang_thi';
  if (!dangChay) return state.thoiGianDaTroiGiay;
  const elapsed = (serverNow() - state.capNhatDongHoLuc) / 1000;
  return state.thoiGianDaTroiGiay + elapsed;
}

import type { LiveMatchState } from '../../types/live';
import { createCourtSnapshotGuard, ensureStarted, ensureJoinedCourt, getConnection } from './matchHubConnection';
import { serverNow } from './serverClock';
const snapshotGuard = createCourtSnapshotGuard();
const cache = new Map<string, LiveMatchState | null>();
const listenersByCourtId = new Map<string, Set<(state: LiveMatchState | null) => void>>();

function notify(courtId: string, state: LiveMatchState | null) {
  cache.set(courtId, state);
  listenersByCourtId.get(courtId)?.forEach((cb) => cb(state));
}

let handlersRegistered = false;
function ensureHandlersRegistered() {
  if (handlersRegistered) return;
  handlersRegistered = true;
  const conn = getConnection();

  conn.on('CourtSnapshot', (courtId: string, snapshot: { matchState: LiveMatchState | null }) => {
    if (snapshotGuard.accepts(courtId)) {
      notify(courtId, snapshot.matchState ?? null);
    }
  });
  conn.on('MatchStateUpdated', (courtId: string, state: LiveMatchState) => {
    notify(courtId, state);
  });
  conn.on('MatchStateCleared', (courtId: string) => {
    notify(courtId, null);
  });
}

export function getMatchSnapshot(courtId: string): LiveMatchState | null {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  return cache.get(courtId) ?? null;
}

export function publishMatchState(state: LiveMatchState): void {
  ensureHandlersRegistered();
  const finishWrite = snapshotGuard.begin(state.courtId);
  ensureJoinedCourt(state.courtId)
    .then(() => ensureStarted())
    .then((conn) => conn.invoke('PublishMatchState', state.courtId, state))
    .then(finishWrite, () => {
      finishWrite();
      void ensureJoinedCourt(state.courtId, true).catch(() => {});
    });
}

// Chỉ gửi những trường thư ký sửa. Chờ máy chủ xác nhận tỷ số trên cùng
// luồng sự kiện mà các màn hình còn lại đang nhận.
async function invokeMatchEdit<T>(state: LiveMatchState, method: string, ...args: unknown[]): Promise<T> {
  await ensureJoinedCourt(state.courtId);
  const conn = await ensureStarted();
  try {
    return await conn.invoke<T>(method, state.courtId, state.matchId, state.matchRunId ?? null, ...args);
  } catch (error) {
    void ensureJoinedCourt(state.courtId, true).catch(() => {});
    throw error;
  }
}

export function patchMatchState(state: LiveMatchState, changes: Partial<LiveMatchState>,
  scoreAction?: 'penaltyDo' | 'penaltyXanh' | 'restart'): Promise<void> {
  const fields: Record<string, unknown> = {};
  const expected: Record<string, unknown> = { trangThai: state.trangThai, hiepHienTai: state.hiepHienTai };
  for (const key of Object.keys(changes) as (keyof LiveMatchState)[]) {
    fields[key] = changes[key] ?? null;
    expected[key] = state[key] ?? null;
  }
  // Quyết định hết hiệp hoặc xử thắng phụ thuộc vào tỷ số lúc thư ký nhìn thấy.
  if ('hetHiepLuc' in changes || changes.trangThai === 'da_ket_thuc') {
    expected.diemChinhThucDo = state.diemChinhThucDo;
    expected.diemChinhThucXanh = state.diemChinhThucXanh;
  }
  return invokeMatchEdit(state, 'PatchMatchState', fields, expected, scoreAction ?? null);
}

export function changeMatchScore(state: LiveMatchState, side: 'do' | 'xanh', delta: number,
  undoLogId: string | null, matchTimeLabel: string | null): Promise<string> {
  return invokeMatchEdit(state, 'ChangeMatchScore', side, delta, undoLogId, matchTimeLabel);
}

// xoaLuuTru mặc định true (giữ hành vi cũ) — truyền false khi trận
// THẬT SỰ đã kết thúc bình thường, để backend GIỮ LẠI bản lưu phục vụ
// tính năng "Xem lại trận đã kết thúc" (xem đúng comment ở
// ClearMatchState trong MatchHub.cs backend).
export function clearMatchState(courtId: string, xoaLuuTru = true): void {
  ensureHandlersRegistered();
  const finishWrite = snapshotGuard.begin(courtId);
  notify(courtId, null);
  ensureStarted()
    .then((conn) => conn.invoke('ClearMatchState', courtId, xoaLuuTru))
    .then(finishWrite, () => {
      finishWrite();
      void ensureJoinedCourt(courtId, true).catch(() => {});
    });
}

export function subscribeMatchState(
  courtId: string,
  onChange: (state: LiveMatchState | null) => void,
): () => void {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  if (!listenersByCourtId.has(courtId)) listenersByCourtId.set(courtId, new Set());
  listenersByCourtId.get(courtId)!.add(onChange);
  return () => {
    listenersByCourtId.get(courtId)?.delete(onChange);
  };
}

// 2 hàm dưới thuần tính toán, không đụng gì tới mạng — giữ y nguyên.
export function tinhThoiGianConLai(state: LiveMatchState): number {
  const dangChay = state.trangThai === 'dang_thi' || state.trangThai === 'nghi_giua_hiep';
  if (!dangChay) return state.thoiGianConLaiGiay;
  const daTroiQuaGiay = (serverNow() - state.capNhatDongHoLuc) / 1000;
  return Math.max(0, Math.round(state.thoiGianConLaiGiay - daTroiQuaGiay));
}

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

// Nhãn "Hiệp X - MM:SS" để ghi kèm vào Nhật ký trận đấu — tính ở ĐÂY
// (frontend), KHÔNG để backend tự tính lại. Backend tự tính dựa vào
// state nó đang lưu trong bộ nhớ, đúng lúc ghi log có thể state đó
// chưa đầy đủ (VD vừa restart backend, chưa ai vào lại đúng sân đó) —
// khi đó backend trả về null, phía hiển thị lại rơi về giờ thực (đồng
// hồ hệ thống) thay vì đồng hồ đếm ngược trận đấu, gây lẫn lộn 2 loại
// giờ khác nhau trong cùng 1 nhật ký. Ở đây LUÔN có sẵn state đầy đủ
// (đang hiển thị ngay trên màn hình), nên tính xong gửi thẳng lên,
// backend chỉ cần lưu lại nguyên văn, không tự đoán lại nữa.
export function tinhNhanThoiGianTran(state: LiveMatchState): string {
  const giay = tinhThoiGianConLai(state);
  return `Hiệp ${state.hiepHienTai} - ${formatMmSs(giay)}`;
}
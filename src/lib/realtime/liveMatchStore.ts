import type { LiveMatchState } from '../../types/live';
import type { Match } from '../../types';
import { ensureStarted, ensureJoinedCourt, getConnection } from './matchHubConnection';
import { serverNow } from './serverClock';
const cache = new Map<string, LiveMatchState | null>();
const listenersByCourtId = new Map<string, Set<(state: LiveMatchState | null) => void>>();

function notify(courtId: string, state: LiveMatchState | null) {
  cache.set(courtId, state);
  listenersByCourtId.get(courtId)?.forEach((cb) => cb(state));
}

const delayedCourts = new Set<string>();
const brokenCourts = new Set<string>();
const storageListeners = new Set<() => void>();
function updatePressStorage(delayed: boolean, courtId: string) {
  if (delayedCourts.has(courtId) === delayed) return;
  if (delayed) delayedCourts.add(courtId);
  else delayedCourts.delete(courtId);
  storageListeners.forEach(listener => listener());
}
export function isPressStorageDelayed(courtId: string) {
  return delayedCourts.has(courtId);
}
function updatePressBroken(broken: boolean, courtId: string) {
  if (brokenCourts.has(courtId) === broken) return;
  if (broken) brokenCourts.add(courtId);
  else brokenCourts.delete(courtId);
  storageListeners.forEach(listener => listener());
}
// Có phiếu chấm không ghi được vào trận nên máy chủ đã để riêng, thư ký phải đối chiếu tỷ số.
export function hasBrokenPress(courtId: string) {
  return brokenCourts.has(courtId);
}
export function subscribePressStorage(listener: () => void) {
  ensureHandlersRegistered();
  storageListeners.add(listener);
  return () => { storageListeners.delete(listener); };
}

// Máy chủ báo đúng một lần lúc hết giờ hiệp, dùng để reo chuông.
type TimeUpListener = (courtId: string, matchId: string) => void;
const timeUpListeners = new Set<TimeUpListener>();
export function subscribeRoundTimeUp(listener: TimeUpListener) {
  ensureHandlersRegistered();
  timeUpListeners.add(listener);
  return () => { timeUpListeners.delete(listener); };
}

let handlersRegistered = false;
function ensureHandlersRegistered() {
  if (handlersRegistered) return;
  handlersRegistered = true;
  const conn = getConnection();

  conn.on('PressStorageDelayed', updatePressStorage);
  conn.on('PressBroken', (courtId: string) => updatePressBroken(true, courtId));
  conn.on('RoundTimeUp', (courtId: string, matchId: string) =>
    timeUpListeners.forEach(listener => listener(courtId, matchId)));
  conn.on('CourtSnapshot', (courtId: string, snapshot: {
    matchState: LiveMatchState | null;
    pressStorageDelayed?: boolean;
    pressBroken?: boolean;
  }) => {
    updatePressStorage(snapshot.pressStorageDelayed === true, courtId);
    updatePressBroken(snapshot.pressBroken === true, courtId);
    // Máy chủ gửi snapshot cả khi tham gia sân lẫn khi đổi trận đã commit.
    notify(courtId, snapshot.matchState ?? null);
  });
  conn.on('MatchStateUpdated', (courtId: string, state: LiveMatchState) => {
    notify(courtId, state);
  });
  conn.on('MatchStateCleared', (courtId: string) => {
    notify(courtId, null);
  });
}

// Một thành phần khác có thể đã tham gia sân trước khi đăng ký nhận trận.
// Chỉ xin lại nếu đã vào sân nhưng chưa từng nhận trạng thái (kể cả null).
function ensureMatchSnapshot(courtId: string) {
  ensureHandlersRegistered();
  void ensureJoinedCourt(courtId).then(() => {
    if (courtId && !cache.has(courtId)) return ensureJoinedCourt(courtId, true);
  }).catch(() => {});
}

export function getMatchSnapshot(courtId: string): LiveMatchState | null {
  ensureMatchSnapshot(courtId);
  return cache.get(courtId) ?? null;
}

// Ném lỗi nếu máy chủ chưa nhận, để màn hình khôi phục báo lại và giữ những gì đã nhập.
export async function publishMatchState(state: LiveMatchState): Promise<void> {
  ensureHandlersRegistered();
  try {
    await ensureJoinedCourt(state.courtId);
    const conn = await ensureStarted();
    await conn.invoke('PublishMatchState', state.courtId, state);
  } catch (error) {
    void ensureJoinedCourt(state.courtId, true).catch(() => {});
    throw error;
  }
}

// Gửi đúng trận và phiên đang thấy. Không thay cache trước khi máy chủ xác nhận.
export async function switchCourtMatch(courtId: string, current: Match | null, next: Match | null) {
  ensureHandlersRegistered();
  const previous = cache.get(courtId);
  try {
    // Khi vừa vào trang hoặc đổi sân có thể chưa nhận được mã phiên.
    await ensureJoinedCourt(courtId, !!current && !previous);
    const seen = previous ?? cache.get(courtId);
    const expectedRunId = seen?.matchRunId ?? null;
    const conn = await ensureStarted();
    await conn.invoke('SwitchCourtMatch', courtId, current?.id ?? null, expectedRunId,
      next?.id ?? null, next?.athleteRedId ?? null, next?.athleteBlueId ?? null);
  } catch (error) {
    // Mất ACK không có nghĩa là lệnh chưa được ghi. Chỉ đọc lại, không gửi lại lệnh.
    await ensureJoinedCourt(courtId, true).catch(() => {});
    throw error;
  }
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

// Máy chủ tính nhắc nhở, cảnh cáo, trừ điểm và ghi nhật ký. Trừ khi đang 0 là hoàn tác cảnh cáo.
export function changeReminder(state: LiveMatchState, side: 'do' | 'xanh', delta: 1 | -1): Promise<void> {
  return invokeMatchEdit(state, 'ChangeReminder', side, delta);
}

export function patchMatchState(state: LiveMatchState, changes: Partial<LiveMatchState>,
  scoreAction?: 'restart'): Promise<void> {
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

export function subscribeMatchState(
  courtId: string,
  onChange: (state: LiveMatchState | null) => void,
): () => void {
  ensureMatchSnapshot(courtId);
  if (!listenersByCourtId.has(courtId)) listenersByCourtId.set(courtId, new Set());
  listenersByCourtId.get(courtId)!.add(onChange);
  return () => {
    listenersByCourtId.get(courtId)?.delete(onChange);
  };
}

// Lời báo của máy chủ, bỏ phần đầu tiếng Anh do SignalR thêm vào.
export function hubMessage(error: unknown): string | null {
  return error instanceof Error ? (error.message.split('HubException: ')[1] ?? null) : null;
}

// Các hàm dưới thuần tính toán, không đụng gì tới mạng — giữ y nguyên.
export function tinhThoiGianConLai(state: LiveMatchState): number {
  const dangChay = state.trangThai === 'dang_thi' || state.trangThai === 'nghi_giua_hiep';
  // Làm tròn lên: chỉ về 0 khi thật sự hết giờ, và không nhảy số lúc tạm dừng.
  if (!dangChay) return Math.ceil(state.thoiGianConLaiGiay);
  const daTroiQuaGiay = Math.max(0, serverNow() - state.capNhatDongHoLuc) / 1000;
  return Math.max(0, Math.ceil(state.thoiGianConLaiGiay - daTroiQuaGiay));
}

export function tinhYTeConLai(state: LiveMatchState): number {
  if (state.trangThai !== 'y_te') return 0;
  return Math.max(0, Math.ceil(60 - (serverNow() - state.yTeBatDauLuc) / 1000));
}

// Đòn vừa làm trận tự kết thúc còn trong cửa sổ đồng thuận, phiếu bổ sung có thể đổi mức điểm.
export function conNhanPhieuBoSung(state: LiveMatchState, mau: 'do' | 'xanh'): boolean {
  return state.trangThai === 'da_ket_thuc' && (state.donVuaGhi?.[mau] ?? 0) > serverNow();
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
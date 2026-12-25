import type { LiveMatchState } from '../../types/live';
import { isReady, ensureStarted, ensureJoinedCourt, getConnection } from './matchHubConnection';

export interface MatchLogEntry {
  id: string;
  luc: string;
  noiDung: string;
  matchTimeLabel?: string | null;
  giamDinhId?: string | null;
}
export interface ConsensusEvent {
  mau: 'do' | 'xanh';
  diem: number;
  diemCu?: number; // Có giá trị khi phiếu đến sau làm đổi mức điểm của đòn đã ghi.
  soLuong: number;
  luc: string;
}
export interface LightPressEvent {
  giamDinhId: string;
  tenTrongTai: string;
  mau: 'do' | 'xanh';
  diem: number;
  luc: string;
}

const logCache = new Map<string, MatchLogEntry[]>();
const logListeners = new Map<string, Set<(log: MatchLogEntry[]) => void>>();
const consensusListeners = new Map<string, Set<(e: ConsensusEvent) => void>>();
const pressListeners = new Map<string, Set<(e: LightPressEvent) => void>>();
const rejectListeners = new Set<(message: string) => void>();

function notifyLog(courtId: string, log: MatchLogEntry[]) {
  logCache.set(courtId, log);
  logListeners.get(courtId)?.forEach((cb) => cb(log));
}

let handlersRegistered = false;
function ensureHandlersRegistered() {
  if (handlersRegistered) return;
  handlersRegistered = true;
  const conn = getConnection();

  conn.on('CourtSnapshot', (courtId: string, snapshot: { log: MatchLogEntry[] }) => {
    notifyLog(courtId, snapshot.log ?? []);
  });
  conn.on('LogEntryAdded', (courtId: string, entry: MatchLogEntry) => {
    notifyLog(courtId, [...(logCache.get(courtId) ?? []), entry]);
  });
  conn.on('LogEntryRemoved', (courtId: string, id: string) => {
    notifyLog(courtId, (logCache.get(courtId) ?? []).filter((e) => e.id !== id));
  });
  conn.on(
    'ConsensusScored',
    (courtId: string, mau: 'do' | 'xanh', diem: number, soLuong: number, luc: string) => {
      consensusListeners.get(courtId)?.forEach((cb) => cb({ mau, diem, soLuong, luc }));
    },
  );
  conn.on(
    'ConsensusCorrected',
    (courtId: string, mau: 'do' | 'xanh', diemCu: number, diem: number, soLuong: number, luc: string) => {
      consensusListeners.get(courtId)?.forEach((cb) => cb({ mau, diem, diemCu, soLuong, luc }));
    },
  );
  conn.on(
    'LightPressed',
    (courtId: string, giamDinhId: string, tenTrongTai: string, mau: 'do' | 'xanh', diem: number, luc: string) => {
      pressListeners.get(courtId)?.forEach((cb) => cb({ giamDinhId, tenTrongTai, mau, diem, luc }));
    },
  );
  conn.on('PressRejected', (message: string) => {
    rejectListeners.forEach((cb) => cb(message));
  });
}

// Chốt ngữ cảnh ngay lúc bấm. Không xếp hàng một lần bấm qua lần nối lại.
export function pressLight(
  live: LiveMatchState,
  judgeId: string,
  color: 'do' | 'xanh',
  points: 1 | 2,
  matchTimeLabel: string,
  deviceToken: string,
): void {
  ensureHandlersRegistered();
  const { courtId, matchId, hiepHienTai } = live;
  // Trận vừa tự kết thúc thì chỉ còn phiên của đòn đó, máy chủ chỉ nhận phiếu bổ sung.
  const pressSessionId = live.pressSessionId ?? live.donVuaGhi?.phien;
  const connectionId = getConnection().connectionId;
  const reject = (message: string) => rejectListeners.forEach(listener => listener(message));
  if (!connectionId || !pressSessionId || !isReady(courtId)) {
    reject('Máy chưa kết nối với phiên chấm hiện tại.');
    return;
  }
  void ensureStarted().then(async conn => {
    if (conn.connectionId !== connectionId || !isReady(courtId)) {
      reject('Kết nối vừa thay đổi. Lượt bấm cũ đã được bỏ qua.');
      return;
    }
    const message = await conn.invoke<string | null>('PressLightForRound',
      courtId, matchId, hiepHienTai, pressSessionId, judgeId, color, points, matchTimeLabel, deviceToken);
    if (message) {
      reject(message);
      void ensureJoinedCourt(courtId, true).catch(() => {});
    }
  }).catch(() => {
    reject('Chưa nhận được xác nhận. Hãy đối chiếu nhật ký sân.');
    void ensureJoinedCourt(courtId, true).catch(() => {});
  });
}

export function getMatchLog(courtId: string): MatchLogEntry[] {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  return logCache.get(courtId) ?? [];
}



export function subscribeMatchLog(courtId: string, onChange: (log: MatchLogEntry[]) => void): () => void {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  if (!logListeners.has(courtId)) logListeners.set(courtId, new Set());
  logListeners.get(courtId)!.add(onChange);
  return () => {
    logListeners.get(courtId)?.delete(onChange);
  };
}

export function subscribeConsensus(courtId: string, onConsensus: (e: ConsensusEvent) => void): () => void {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  if (!consensusListeners.has(courtId)) consensusListeners.set(courtId, new Set());
  consensusListeners.get(courtId)!.add(onConsensus);
  return () => {
    consensusListeners.get(courtId)?.delete(onConsensus);
  };
}

export function subscribeLightPressed(courtId: string, onPress: (e: LightPressEvent) => void): () => void {
  ensureHandlersRegistered();
  ensureJoinedCourt(courtId).catch(() => {});
  if (!pressListeners.has(courtId)) pressListeners.set(courtId, new Set());
  pressListeners.get(courtId)!.add(onPress);
  return () => {
    pressListeners.get(courtId)?.delete(onPress);
  };
}

export function subscribeRejected(onReject: (message: string) => void): () => void {
  ensureHandlersRegistered();
  rejectListeners.add(onReject);
  return () => {
    rejectListeners.delete(onReject);
  };
}
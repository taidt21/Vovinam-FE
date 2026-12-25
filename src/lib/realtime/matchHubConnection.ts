import * as signalR from '@microsoft/signalr';
import { calibrateServerClock } from './serverClock';
import { getAdminToken } from '../api/adminAuth';

let connection: signalR.HubConnection | null = null;
let starting: Promise<signalR.HubConnection> | null = null;
let readyId: string | null = null;
let startedWithToken: string | null | undefined;
let tournamentVersion: string | null = null;
let reloading = false;
const courts = new Set<string>();
const joined = new Set<string>();
const joining = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function reloadTournament() {
  if (reloading) return;
  reloading = true;
  window.location.reload();
}

// Kết nối WebSocket chưa đủ để chấm. Chờ xác nhận phiên giải và dữ liệu của đúng sân.
export function isReady(courtId?: string): boolean {
  return !reloading && !!readyId && connection?.connectionId === readyId
    && connection.state === signalR.HubConnectionState.Connected
    && startedWithToken === getAdminToken() && (!courtId || joined.has(courtId));
}

function notify() {
  listeners.forEach(listener => listener());
}

function disconnected() {
  readyId = null;
  joined.clear();
  joining.clear();
  notify();
}

function joinCourt(conn: signalR.HubConnection, courtId: string, force: boolean): Promise<void> {
  const pending = joining.get(courtId);
  if (pending) return pending;
  if (!force && joined.has(courtId)) return Promise.resolve();
  const id = readyId;
  const request = conn.invoke('JoinCourt', courtId)
    .then(() => {
      if (id !== readyId || joining.get(courtId) !== request || !isReady())
        throw new Error('Kết nối sân đã thay đổi.');
      joined.add(courtId);
    })
    .catch(error => {
      if (joining.get(courtId) === request) joined.delete(courtId);
      throw error;
    })
    .finally(() => {
      if (joining.get(courtId) === request) {
        joining.delete(courtId);
        notify();
      }
    });
  joining.set(courtId, request);
  if (force && joined.delete(courtId)) notify();
  return request;
}

function restoreCourts(conn: signalR.HubConnection) {
  for (const courtId of courts) {
    if (!joined.has(courtId) && !joining.has(courtId))
      void joinCourt(conn, courtId, false).catch(() => {});
  }
}

// Sau khi SignalR hết số lần thử, chỉ một bộ hẹn giờ nối lại cho cả trang.
// Sân đã nhận dữ liệu không phải tham gia lại khi một sân khác bị lỗi.
function recover() {
  if (reloading || (!listeners.size && !courts.size)) return;
  if (isReady()) restoreCourts(getConnection());
  else void ensureStarted().catch(() => {});
}

function build(): signalR.HubConnection {
  const conn = new signalR.HubConnectionBuilder()
    .withUrl('/hubs/match', { accessTokenFactory: () => getAdminToken() ?? '' })
    .withAutomaticReconnect([0, 500, 1000, 2000, 5000])
    .build();
  conn.on('TournamentReset', (version: string) => {
    if (version !== tournamentVersion) reloadTournament();
  });
  conn.onreconnecting(disconnected);
  conn.onclose(disconnected);
  conn.onreconnected(recover);
  window.setInterval(recover, 5000);
  window.setInterval(() => {
    if (isReady()) void calibrateServerClock();
  }, 60_000);
  window.addEventListener('online', recover);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    recover();
    if (isReady()) void calibrateServerClock();
  });
  return conn;
}

export function getConnection(): signalR.HubConnection {
  if (!connection) connection = build();
  return connection;
}

async function start(conn: signalR.HubConnection): Promise<signalR.HubConnection> {
  const token = getAdminToken();
  if (conn.state === signalR.HubConnectionState.Connected && startedWithToken !== token)
    await conn.stop();
  if (conn.state === signalR.HubConnectionState.Disconnected) {
    startedWithToken = token;
    await conn.start();
  }
  const id = conn.connectionId;
  if (!id || conn.state !== signalR.HubConnectionState.Connected)
    throw new Error('Đang kết nối lại với máy chủ.');

  const version = await conn.invoke<string>('SyncTournament', tournamentVersion);
  // Đo lại độ lệch giờ trước khi mở sân, nhưng không để API thời gian chặn kết nối.
  await Promise.race([calibrateServerClock(), new Promise(resolve => window.setTimeout(resolve, 1500))]);
  if (conn.connectionId !== id || token !== getAdminToken() || reloading)
    throw new Error('Kết nối sân đã đổi.');
  if (tournamentVersion !== null && version !== tournamentVersion) {
    reloadTournament();
    throw new Error('Giải đấu đã được đặt lại.');
  }
  tournamentVersion = version;
  readyId = id;
  restoreCourts(conn);
  notify();
  return conn;
}

export async function ensureStarted(): Promise<signalR.HubConnection> {
  const conn = getConnection();
  if (isReady()) return conn;
  if (reloading || conn.state === signalR.HubConnectionState.Reconnecting)
    throw new Error('Đang đồng bộ lại sân.');
  if (!starting) starting = start(conn).finally(() => { starting = null; });
  return starting;
}

export async function ensureJoinedCourt(courtId: string, force = false): Promise<void> {
  if (!courtId) return;
  courts.add(courtId);
  const conn = await ensureStarted();
  if (!isReady()) throw new Error('Phiên sân chưa sẵn sàng.');
  await joinCourt(conn, courtId, force);
}

export function subscribeConnectionState(onChange: (connected: boolean) => void, courtId?: string): () => void {
  let previous: boolean | undefined;
  const listener = () => {
    const next = isReady(courtId);
    if (previous === next) return;
    previous = next;
    onChange(next);
  };
  listeners.add(listener);
  listener();
  if (courtId) void ensureJoinedCourt(courtId).catch(() => {});
  else void ensureStarted().catch(() => {});
  return () => { listeners.delete(listener); };
}

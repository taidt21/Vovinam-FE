import { getConnection, subscribeConnectionState } from './matchHubConnection';

// Đăng ký trước khi đọc. Nếu có thay đổi giữa hai thời điểm, bỏ kết quả
// cũ và đọc lại một lần sau khi yêu cầu đang chạy kết thúc.
export function watchHubData<T>(
  events: string[],
  read: () => Promise<T>,
  apply: (value: T) => void,
  options: { accepts?: (payload: unknown) => boolean; invalidate?: () => void; onError?: () => void } = {},
) {
  const hub = getConnection();
  let active = true;
  let connected: boolean | undefined;
  let revision = 0;
  let session = 0;
  let pending: Promise<void> | undefined;
  let retry = 0;

  function refresh() {
    if (!active) return Promise.resolve();
    revision++;
    clearTimeout(retry);
    const current = session;
    if (!pending) pending = Promise.resolve().then(() => load(current));
    return pending;
  }

  async function load(current: number) {
    while (active && current === session) {
      const requested = revision;
      try {
        const value = await read();
        if (active && current === session && requested === revision) apply(value);
      } catch {
        if (active && current === session && requested === revision) {
          options.onError?.();
          retry = window.setTimeout(refresh, 5000);
        }
      }
      if (requested === revision) break;
    }
    if (current === session) pending = undefined;
  }

  function changed(payload: unknown) {
    if (options.accepts && !options.accepts(payload)) return;
    reset();
  }
  function reset() {
    options.invalidate?.();
    refresh();
  }
  function resume() {
    if (document.visibilityState === 'visible') {
      reset();
    }
  }

  events.forEach(event => hub.on(event, changed));
  hub.on('TournamentReset', reset);
  const unsubscribe = subscribeConnectionState(up => {
    const initial = connected === undefined;
    connected = up;
    // Không chờ request của phiên cũ bị treo mới đọc dữ liệu sau khi nối lại.
    session++;
    pending = undefined;
    clearTimeout(retry);
    options.invalidate?.();
    if (up) void refresh();
    else if (initial) retry = window.setTimeout(refresh, 250);
  });
  const fallback = window.setInterval(() => {
    if (!connected && !pending) void refresh();
  }, 15000);
  document.addEventListener('visibilitychange', resume);
  function unsubscribeAll() {
    active = false;
    clearTimeout(retry);
    clearInterval(fallback);
    unsubscribe();
    events.forEach(event => hub.off(event, changed));
    hub.off('TournamentReset', reset);
    document.removeEventListener('visibilitychange', resume);
  }
  return Object.assign(unsubscribeAll, { refresh });
}

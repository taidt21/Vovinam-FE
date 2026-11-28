import { ensureStarted, getConnection, subscribeConnectionState } from './matchHubConnection';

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
  let pending: Promise<void> | undefined;
  let retry = 0;

  function refresh() {
    revision++;
    clearTimeout(retry);
    if (!pending) pending = Promise.resolve().then(load);
    return pending;
  }

  async function load() {
    while (active) {
      const requested = revision;
      try {
        const value = await read();
        if (active && requested === revision) apply(value);
      } catch {
        if (active && requested === revision) {
          options.onError?.();
          retry = window.setTimeout(refresh, 5000);
        }
      }
      if (requested === revision) break;
    }
    pending = undefined;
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
      void ensureStarted().catch(() => {});
    }
  }

  events.forEach(event => hub.on(event, changed));
  hub.on('TournamentReset', reset);
  const unsubscribe = subscribeConnectionState(up => {
    if (up === connected) return;
    const initial = connected === undefined;
    connected = up;
    if (initial || up) reset();
    else {
      options.invalidate?.();
      revision++;
    }
  });
  void ensureStarted().catch(() => {});
  const fallback = window.setInterval(() => {
    if (!connected) {
      if (!pending) refresh();
      void ensureStarted().catch(() => {});
    }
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

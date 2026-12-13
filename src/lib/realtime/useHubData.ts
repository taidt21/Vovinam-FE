import { useCallback, useEffect, useRef, useState } from 'react';
import { watchHubData } from './watchHubData';

// Có thể giữ dữ liệu đã xác nhận để hiển thị trong khi đọc lại.
// isCurrent cho biết khi nào có thể dùng dữ liệu để tự xếp lượt tiếp theo.
export function useHubData<T>(
  event: string | string[],
  read: () => Promise<T>,
  initial: T,
  accepts?: (payload: unknown) => boolean,
) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [isCurrent, setCurrent] = useState(false);
  const subscription = useRef<ReturnType<typeof watchHubData> | null>(null);
  useEffect(() => {
    const stop = watchHubData(typeof event === 'string' ? [event] : event, read, data => {
      setValue(data);
      setCurrent(true);
      setStatus('ready');
    }, {
      accepts,
      invalidate: () => setCurrent(false),
      onError: () => setStatus(previous => previous === 'ready' ? 'ready' : 'error'),
    });
    subscription.current = stop;
    return () => {
      subscription.current = null;
      stop();
    };
  }, [event, read, accepts]);
  const refresh = useCallback(() => {
    setCurrent(false);
    return subscription.current?.refresh();
  }, []);
  return { value, setValue, status, isCurrent, refresh };
}

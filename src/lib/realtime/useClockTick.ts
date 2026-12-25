import { useEffect, useRef, useState } from 'react';

// Vẽ lại đúng lúc số giây đổi. Mọi màn hình tính từ cùng giờ máy chủ nên đổi số cùng lúc,
// không phụ thuộc trang nào mở trước như bộ hẹn mỗi giây. read trả về đúng giá trị đang hiện.
export function useClockTick(read: () => string | number): void {
  const [, setTick] = useState(0);
  const latest = useRef(read);
  latest.current = read;
  useEffect(() => {
    let shown = latest.current();
    const id = setInterval(() => {
      const value = latest.current();
      if (value === shown) return;
      shown = value;
      setTick((n) => n + 1);
    }, 50);
    return () => clearInterval(id);
  }, []);
}

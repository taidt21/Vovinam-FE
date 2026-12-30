import { useCallback, useEffect, useState } from 'react';
import { getAdminToken } from '../api/adminAuth';

export interface WebResultsStatus {
  web: string | null; // tên miền đang kết nối, null là chưa có mã kết nối
  bat: boolean;
  giaiKhac: boolean; // đã bật cho giải trước, dữ liệu giải hiện tại thì chưa
  guiLuc: string | null;
  loi: string | null;
  loiTu: string | null;
  canhBao: boolean; // chưa gửi được trong vài phút
  trang: string | null; // trang kết quả cho mọi người xem
}

// Hỏi lại định kỳ vì trạng thái đổi theo đường mạng, không theo thao tác trên trang.
// Đây là việc chạy nền nên không dùng apiGet: hết phiên đăng nhập thì bỏ qua,
// không đẩy người đang điều hành sân về trang đăng nhập.
export function useWebResultsStatus(everyMs: number, enabled = true) {
  const [status, setStatus] = useState<WebResultsStatus | null>(null);

  const reload = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ket-qua-web', {
        headers: { Authorization: `Bearer ${getAdminToken()}` },
      });
      if (res.ok) setStatus(await res.json());
    } catch {
      // Máy chủ đang khởi động lại: giữ trạng thái cũ, lần sau hỏi tiếp.
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void reload();
    const timer = window.setInterval(reload, everyMs);
    return () => window.clearInterval(timer);
  }, [enabled, everyMs, reload]);

  return { status, reload };
}

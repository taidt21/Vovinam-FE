import { apiGet } from '../api/api';

let offsetMs = 0;
let bestRoundTrip = Infinity;
let measuredAt = 0;
let running: Promise<void> | null = null;
const SAMPLES = 5;
const KEEP_MS = 5 * 60_000;

// Ước lượng độ lệch giữa đồng hồ máy này và máy chủ, giả định đường đi và về bằng nhau.
// Sai số tối đa bằng nửa thời gian đi về, nên đo nhiều lần và chỉ giữ lần nhanh nhất:
// một nhịp Wi-Fi chậm không làm đồng hồ của máy này lệch khỏi các màn hình khác.
export function calibrateServerClock(): Promise<void> {
  running ??= measure().finally(() => { running = null; });
  return running;
}

async function measure(): Promise<void> {
  // Đồng hồ máy có thể trôi dần, không giữ mãi một mẫu cũ.
  if (Math.abs(Date.now() - measuredAt) > KEEP_MS) bestRoundTrip = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    try {
      const t0 = Date.now();
      const serverMs = await apiGet<number>('/time');
      const t1 = Date.now();
      const roundTrip = t1 - t0;
      // Bỏ mẫu trả về muộn lúc điện thoại ngủ hoặc giờ máy vừa bị chỉnh.
      if (roundTrip < 0 || roundTrip > 3000 || !Number.isFinite(serverMs)) continue;
      const offset = serverMs + roundTrip / 2 - t1;
      // Lệch quá sai số của cả hai lần đo nghĩa là giờ của máy vừa bị đổi.
      const clockChanged = Math.abs(offset - offsetMs) > (roundTrip + bestRoundTrip) / 2 + 5;
      if (roundTrip > bestRoundTrip && !clockChanged) continue;
      offsetMs = offset;
      bestRoundTrip = roundTrip;
      measuredAt = t1;
    } catch {
      return; // Giữ độ lệch cũ, lần đo sau thử lại.
    }
  }
}

// "Giờ hiện tại" theo ước lượng đồng hồ SERVER — dùng hàm này thay cho
// Date.now() ở MỌI nơi liên quan tới đồng hồ trận đấu, để mọi thiết bị
// (dù đồng hồ Windows riêng lệch nhau) tính ra cùng 1 kết quả.
export function serverNow(): number {
  return Date.now() + offsetMs;
}
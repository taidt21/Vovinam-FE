import { getAdminToken, adminLogout } from './adminAuth';

const BASE = '/api';

async function handle<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    // Token không còn hợp lệ (hết hạn, hoặc tài khoản/role đã đổi) —
    // trước đây chỉ ném lỗi ra console, trang vẫn đứng yên trông như bị
    // treo/lỗi vô cớ. Giờ dọn phiên đăng nhập cũ rồi đưa thẳng về trang
    // đăng nhập, thay vì để mỗi lần gọi API lại âm thầm 401 tiếp.
    adminLogout();
    if (!window.location.pathname.startsWith('/admin-dang-nhap')) {
      window.location.href = '/admin-dang-nhap';
    }
    throw new Error('Phiên đăng nhập đã hết hạn — vui lòng đăng nhập lại.');
  }
  if (!res.ok) {
    let message = `Lỗi ${res.status}`;
    const text = await res.text().catch(() => '');
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string') message = parsed;
      else if (typeof parsed?.message === 'string') message = parsed.message;
      else if (typeof parsed?.title === 'string') message = parsed.title;
    } catch {
      message = text || message;
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

function authHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function apiGet<T>(path: string, extraHeaders?: Record<string, string>): Promise<T> {
  return fetch(`${BASE}${path}`, { headers: { ...authHeaders(), ...extraHeaders } }).then((r) => handle<T>(r));
}

export function apiPost<T>(
  path: string,
  body: unknown,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  return fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...extraHeaders },
    body: JSON.stringify(body),
  }).then((r) => handle<T>(r));
}

export function apiPut<T>(
  path: string,
  body: unknown,
  extraHeaders?: Record<string, string>,
): Promise<T> {
  return fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...extraHeaders },
    body: JSON.stringify(body),
  }).then((r) => handle<T>(r));
}

// Upload file (multipart/form-data) — KHÔNG tự set Content-Type như
// apiPost, để trình duyệt tự thêm đúng boundary; set tay vào là hỏng
// luôn request.
export function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  return fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  }).then((r) => handle<T>(r));
}

// Tệp lớn: gửi và nhận nguyên tệp, không đọc thành chuỗi trong trình duyệt.
export async function apiDownload(path: string): Promise<Blob> {
  const res = await fetch(`${BASE}${path}`, { headers: authHeaders() });
  return res.ok ? res.blob() : handle<Blob>(res);
}

export function apiSendFile(path: string, file: File): Promise<void> {
  return fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: file,
  }).then((r) => handle<void>(r));
}

export function apiDelete(path: string): Promise<void> {
  return fetch(`${BASE}${path}`, { method: 'DELETE', headers: authHeaders() }).then((r) => handle<void>(r));
}

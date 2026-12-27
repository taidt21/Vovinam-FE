// Bỏ dấu tiếng Việt để so khớp không phân biệt có/không dấu, hoa/thường
export function normalizeVi(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toLowerCase();
}

// Khớp từng từ, không phân biệt dấu: gõ "nu 33" ra "Đối kháng Nữ - 33kg".
export function khopTuKhoa(noiDung: string, tuKhoa: string): boolean {
  const text = normalizeVi(noiDung);
  return normalizeVi(tuKhoa)
    .split(/\s+/)
    .every((tu) => text.includes(tu));
}

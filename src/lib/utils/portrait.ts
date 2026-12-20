// Người Việt xưng hô bằng TÊN (từ cuối cùng trong họ tên đầy đủ), nên lấy
// chữ cái đầu của từ cuối làm avatar mặc định — ví dụ "Nguyễn Minh Khang"
// → "K", chứ không phải "N".
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  return last.slice(0, 1).toUpperCase() || "?";
}

type Gender = "nam" | "nu";

export function defaultPortrait(gender?: Gender, lookup?: string) {
  return gender ? `/vdv-${gender}.jpg` : lookup;
}

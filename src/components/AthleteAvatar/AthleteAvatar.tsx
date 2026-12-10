/** @format */

import { useEffect, useState } from "react";
import styles from "./AthleteAvatar.module.scss";

// Người Việt xưng hô bằng TÊN (từ cuối cùng trong họ tên đầy đủ), nên lấy
// chữ cái đầu của từ cuối làm avatar mặc định — ví dụ "Nguyễn Minh Khang"
// → "K", chứ không phải "N".
function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  return last.slice(0, 1).toUpperCase() || "?";
}

type Gender = "nam" | "nu";

export function defaultPortrait(gender?: Gender, lookup?: string) {
  return gender ? `/vdv-${gender}.jpg` : lookup;
}

export default function AthleteAvatar({
  name, photoUrl, fallbackUrl, size = 72, fill = false,
}: {
  name: string;
  photoUrl?: string | null;
  fallbackUrl?: string;
  size?: number;
  fill?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => setFailed([]), [photoUrl, fallbackUrl]);
  const src = [photoUrl?.trim(), fallbackUrl].find(url => url && !failed.includes(url));
  const style = fill ? { width: "100%", height: "100%" } : { width: size * 3 / 4, height: size };
  if (src) return (
    <img key={src} src={src} alt={name} style={style}
      crossOrigin={fill ? "anonymous" : undefined}
      className={`${styles.avatar} ${styles.idCard}`}
      onError={() => setFailed(old => old.includes(src) ? old : [...old, src])} />
  );
  return <div style={style} role="img" aria-label={name}
    className={`${styles.avatarFallback} ${styles.idCard}`}>{initialsOf(name)}</div>;
}

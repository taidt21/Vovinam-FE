/** @format */

import { useEffect, useMemo, useState } from "react";
import styles from "./AthleteAvatar.module.scss";

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  return last.slice(0, 1).toUpperCase() || "?";
}

type Gender = "nam" | "nu";

export function defaultPortrait(gender?: Gender | "chua_xac_dinh", lookup?: string) {
  return gender === "nam" || gender === "nu" ? `/vdv-${gender}.jpg` : lookup;
}

function isTeamLogoUrl(url?: string | null) {
  const value = (url ?? "").trim().toLowerCase();
  return value.includes("/uploads/teams/") || value.includes("/uploads/logos/");
}

export default function AthleteAvatar({
  name,
  photoUrl,
  fallbackUrl,
  size = 72,
  fill = false,
}: {
  name: string;
  photoUrl?: string | null;
  fallbackUrl?: string;
  size?: number;
  fill?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => setFailed([]), [photoUrl, fallbackUrl]);

  const src = [photoUrl?.trim(), fallbackUrl?.trim()].find(
    (url): url is string => Boolean(url) && !failed.includes(url as string),
  );
  const teamLogo = useMemo(() => isTeamLogoUrl(src), [src]);
  const style = fill ? { width: "100%", height: "100%" } : { width: size, height: size };

  if (src) {
    return (
      <img
        key={src}
        src={src}
        alt={name}
        style={style}
        crossOrigin={fill ? "anonymous" : undefined}
        className={`${styles.avatar} ${teamLogo ? styles.logoAvatar : ""}`.trim()}
        onError={() => setFailed((old) => (old.includes(src) ? old : [...old, src]))}
      />
    );
  }

  return (
    <div style={style} role="img" aria-label={name} className={styles.avatarFallback}>
      {initialsOf(name)}
    </div>
  );
}

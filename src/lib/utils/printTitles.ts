import type { CompetitionEvent } from "../../types";
import { formatEventNhomTuoi } from "./nhomTuoi";

export function reportTitle(name?: string | null): string {
  const title = name?.trim() || "Vovinam";
  return /^giải(?:\s|$)/iu.test(title.normalize("NFC")) ? title : `Giải ${title}`;
}

export function bracketTitle(
  event: Pick<CompetitionEvent, "ten" | "nhomTuoi" | "hangCan">,
  separator = " · ",
): string {
  const parts = [event.ten, formatEventNhomTuoi(event.nhomTuoi)];
  // Tên có thể đã chứa hạng cân, kể cả dạng "Dưới 45 kg" hoặc "Trên 45kg".
  const weights = event.ten.matchAll(/(\d+(?:[.,]\d+)?)\s*kg\b/gi);
  const inName = Array.from(weights).some(
    (match) => Number(match[1].replace(",", ".")) === event.hangCan,
  );
  if (event.hangCan && !inName) parts.push(`${event.hangCan}kg`);
  return parts.join(separator);
}

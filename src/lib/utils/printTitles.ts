import type { CompetitionEvent } from "../../types";
import { formatEventNhomTuoi } from "./nhomTuoi";

export function reportTitle(name?: string | null): string {
  const title = name?.trim() || "Vovinam";
  return /^giải(?:\s|$)/iu.test(title.normalize("NFC")) ? title : `Giải ${title}`;
}

export function bracketTitle(
  event: Pick<CompetitionEvent, "tenDayDu" | "nhomTuoi">,
  separator = " · ",
): string {
  return event.tenDayDu + separator + formatEventNhomTuoi(event.nhomTuoi);
}

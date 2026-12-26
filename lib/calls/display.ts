import type { Lang } from "@/lib/i18n/config";
import { SHOW_SAAS_FEATURES } from "@/lib/feature-flags";

/** "Unknown" is what the database stores for a nameless caller; this is how the panel says it. */
export function callerLabel(name: string, lang: Lang): string {
  return name === "Unknown" && lang === "tr" ? "Bilinmeyen numara" : name;
}

const TOOL_NAMES = /check_availability|book_appointment/;

/**
 * A post-call note without its setup advice ("Ajanda check_availability/…
 * araçlarının tanımlı olduğunu doğrulayın"), which only means something to
 * the operator. The rest of the note stays: the clinic needs to know the
 * appointment wasn't written.
 */
export function noteFor(note: string, isOperator: boolean): string {
  if (SHOW_SAAS_FEATURES || isOperator || !TOOL_NAMES.test(note)) return note;
  return note
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !TOOL_NAMES.test(sentence))
    .join(" ");
}

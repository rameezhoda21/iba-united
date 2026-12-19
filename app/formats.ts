import type { MatchFormat } from "./replay/model";
export const shapes: Record<MatchFormat, string[]> = {
  "11-a-side": ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "3-4-3", "5-3-2"],
  "10-a-side": ["3-4-2", "3-3-3", "4-3-2", "4-4-1", "3-5-1"],
  Futsal: ["1-2-1", "2-2", "3-1", "1-3", "4-0"],
};
export function isIbaGround(venue: string) {
  return /^iba\s+ground$/i.test(venue.trim());
}
// Preserve unprefixed eleven-player formations in existing records.
export function decodeFormation(value = ""): {
  format: MatchFormat;
  shape: string;
} {
  for (const format of ["10-a-side", "Futsal"] as const) {
    if (value === format || value.startsWith(format + ": "))
      return { format, shape: value.slice(format.length + 2) };
  }
  return { format: "11-a-side", shape: value };
}
export function encodeFormation(format: MatchFormat, shape: string) {
  return format === "11-a-side"
    ? shape
    : shape
      ? format + ": " + shape
      : format;
}

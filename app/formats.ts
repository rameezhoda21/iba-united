import type { MatchFormat } from "./replay/model";
export const shapes: Record<MatchFormat, string[]> = {
  "11-a-side": ["4-3-3", "4-4-2", "4-2-3-1", "3-5-2", "3-4-3", "5-3-2"],
  Futsal: ["1-2-1", "2-2", "3-1", "1-3", "4-0"],
};
// The existing API persists formation text. Keep legacy values unchanged and
// give futsal a readable prefix, even when no tactical shape is specified.
export function decodeFormation(value = ""): {
  format: MatchFormat;
  shape: string;
} {
  const futsal = value === "Futsal" || value.startsWith("Futsal: ");
  return {
    format: futsal ? "Futsal" : "11-a-side",
    shape: futsal ? value.slice(8) : value,
  };
}
export function encodeFormation(format: MatchFormat, shape: string) {
  return format === "Futsal" ? (shape ? "Futsal: " + shape : "Futsal") : shape;
}

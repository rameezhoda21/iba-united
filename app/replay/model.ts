// Scores are [home, away]. Dates and times are venue-local. IDs are stable strings.
// Photos should be front-facing, square, tightly cropped, and served with CORS.
export type Footballer = {
  id: string;
  name: string;
  team?: string;
  position?: string;
  number?: number | null;
  photo?: string | null;
  kit?: string;
  skin?: string;
};
export type Incident = {
  type: string;
  minute?: number | string | null;
  scorerId?: string;
  team?: string;
  detail?: string;
  count?: number;
};
export type MatchFormat = "11-a-side" | "10-a-side" | "Futsal";
export type Game = {
  penalties?: [number, number];
  walkover?: boolean;
  format?: MatchFormat;
  id: string;
  home: string;
  away: string;
  score?: [number, number] | null;
  date?: string;
  time?: string;
  type?: string;
  venue?: string;
  city?: string;
  competition?: string;
  round?: string;
  attendance?: number | null;
  referee?: string;
  formation?: string;
  motm?: string | null;
  lineup?: string[];
  events?: Incident[];
};
export type Feed = { players: Footballer[]; matches: Game[] };
export type PhotoSource = (photo: string) => Promise<string | null>;
export const dateLabel = (date?: string) => {
  if (!date) return "Date pending";
  const d = new Date(date.slice(0, 10) + "T12:00:00");
  return Number.isNaN(+d)
    ? date
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};
export function scoreLabel(m: Game) {
  return m.score?.length === 2 && m.score.every(Number.isFinite)
    ? m.score.join(" – ")
    : "vs";
}
export function summary(m: Game, players: Footballer[]) {
  const index = new Map(players.map((p) => [p.id, p]));
  const goals = new Map<string, number>();
  for (const event of m.events ?? []) {
    if (event.type.toLowerCase() === "goal" && event.scorerId)
      goals.set(
        event.scorerId,
        (goals.get(event.scorerId) ?? 0) + (event.count ?? 1),
      );
  }
  const scorers = Array.from(goals.keys()).map(
    (id) => index.get(id) ?? { id, name: "Unknown scorer" },
  );
  const lineup = m.lineup
    ? players.filter((p) => m.lineup?.includes(p.id))
    : players.filter((p) => p.team === m.home || p.team === m.away);
  return { index, goals, scorers, lineup };
}

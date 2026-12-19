// Live team totals contain no event times or opposition player IDs. Never infer them.
import { decodeFormation } from "../formats";
import { db, type State, type Match } from "../data";
import type { Footballer, Game, PhotoSource } from "./model";
export const resolvePhoto: PhotoSource = async (photo) => {
  if (!photo.startsWith("storage:")) return photo;
  if (!db) return null;
  const { data } = await db.storage
    .from("player-photos")
    .createSignedUrl(photo.slice(8), 3600);
  return data?.signedUrl ?? null;
};
export function roster(data: State): Footballer[] {
  return data.players
    .filter((p) => p.status !== "pending")
    .map((p) => ({ ...p, team: "IBA UNITED" }));
}
export function game(data: State, m: Match): Game {
  const cup = data.tournaments.find((c) => c.id === m.tournament);
  const rows = data.appearances.filter((a) => a.match === m.id);
  return {
    id: m.id,
    penalties:
      m.pens_for != null && m.pens_against != null
        ? [m.pens_for, m.pens_against]
        : undefined,
    walkover: m.walkover,
    home: "IBA UNITED",
    away: m.opponent,
    date: m.date,
    venue: m.venue,
    competition: cup?.name ?? "Friendly",
    type: cup?.format || "Friendly",
    round: m.stage,
    format: decodeFormation(m.formation || "").format,
    formation: decodeFormation(m.formation || "").shape,
    motm: m.motm,
    score:
      m.scored === null || m.conceded === null ? null : [m.scored, m.conceded],
    lineup: rows.map((a) => a.player),
    events: rows
      .filter((a) => a.goals > 0)
      .map((a) => ({ type: "Goal", scorerId: a.player, count: a.goals })),
  };
}

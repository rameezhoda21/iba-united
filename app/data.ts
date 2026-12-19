import { db } from "./cloud";
export { db };
export type Player = {
  id: string;
  name: string;
  position: string;
  number: number | null;
  foot: string;
  photo: string;
  status: string;
};
export type Season = { id: string; name: string; archived: boolean };
export type Cup = {
  id: string;
  name: string;
  season: string;
  start: string;
  end: string;
  location: string;
  format: string;
  place: number | null;
};
export type Practice = {
  id: string;
  season: string;
  date: string;
  venue: string;
};
export type Match = Practice & {
  tournament: string | null;
  opponent: string;
  walkover?: boolean;
  pens_for?: number | null;
  pens_against?: number | null;
  scored: number | null;
  conceded: number | null;
  motm: string | null;
  formation: string;
  stage: string;
};
export type State = {
  user: { role: string; status: string; player: string };
  players: Player[];
  seasons: Season[];
  tournaments: Cup[];
  matches: Match[];
  training: Practice[];
  attendance: { session: string; player: string }[];
  availability: { match: string; player: string; available: boolean }[];
  appearances: { match: string; player: string; goals: number }[];
};
export async function request(path: string, data?: unknown): Promise<any> {
  const token = db
    ? (await db.auth.getSession()).data.session?.access_token
    : localStorage.getItem("fiq");
  if (!token && path === "state") path = "public/state";
  if (!token && !["public/state", "login"].includes(path))
    throw Error("Sign in to make changes.");
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token && path !== "public/state"
        ? { Authorization: "Bearer " + token }
        : {}),
    },
    body: JSON.stringify(data),
  });
  if (res.status === 401 && path === "state") return request("public/state");
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("Team server unavailable. Check the API connection.");
  const json = await res.json();
  if (!res.ok)
    throw Error(
      Array.isArray(json.detail)
        ? json.detail
            .map(
              (x: { loc: string[]; msg: string }) =>
                x.loc.slice(1).join(" ") + " " + x.msg,
            )
            .join(", ")
        : json.detail || "Request failed",
    );
  return json;
}
export const hasResult = (m: Match) => !!m.walkover || m.scored !== null;
export function matchScore(m: Match) {
  const normal = m.scored + " \u2013 " + m.conceded;
  return m.pens_for != null && m.pens_against != null
    ? normal + " (" + m.pens_for + " \u2013 " + m.pens_against + " pens)"
    : normal;
}
export const result = (m: Match) =>
  m.walkover
    ? "W"
    : m.pens_for != null && m.pens_against != null
      ? m.pens_for > m.pens_against
        ? "W"
        : "L"
      : m.scored === m.conceded
        ? "D"
        : m.scored! > m.conceded!
          ? "W"
          : "L";
export function stats(ms: Match[]) {
  const played = ms.filter(hasResult);
  const n = played.length,
    w = played.filter((m) => result(m) == "W").length,
    d = played.filter((m) => result(m) == "D").length,
    gf = played.reduce((s, m) => s + (m.scored ?? 0), 0),
    ga = played.reduce((s, m) => s + (m.conceded ?? 0), 0);
  return {
    n,
    w,
    d,
    l: n - w - d,
    gf,
    ga,
    gd: gf - ga,
    cs: played.filter((m) => m.conceded === 0).length,
    pct: n ? Math.round((w / n) * 100) + "%" : "—",
  };
}
export function rank(data: State, ms: Match[]) {
  const ids = new Set(ms.map((m) => m.id));
  const records = data.appearances.filter((a) => ids.has(a.match));
  return data.players
    .filter((p) => p.status != "pending")
    .map((p) => {
      const rows = records.filter((a) => a.player === p.id),
        goals = rows.reduce((s, r) => s + r.goals, 0);
      return {
        ...p,
        goals,
        apps: rows.length,
        rate: rows.length ? (goals / rows.length).toFixed(2) : "—",
        awards: ms.filter((m) => m.motm === p.id).length,
      };
    });
}
export const day = (date: string) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function today() {
  const now = new Date();
  return new Date(+now - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

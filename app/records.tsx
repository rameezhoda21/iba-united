import { matchScore } from "./data";
import { useState } from "react";
import { Award, ChevronRight, Medal, Star } from "lucide-react";
import {
  type Match,
  type Cup,
  type State,
  day,
  rank,
  stats,
  hasResult,
  result,
} from "./data";
import { decodeFormation } from "./formats";
import { CupModel } from "./trophy";

type Props = { data: State; ms: Match[]; open: (id: string) => void };
function score(m: Match) {
  return m.walkover ? "Walkover win" : matchScore(m);
}

function SeasonRecords({
  games,
  open,
  name,
}: {
  games: Match[];
  open: Props["open"];
  name: string;
}) {
  const wins = games.filter((m) => result(m) === "W");
  const margin = (m: Match) => m.scored! - m.conceded!;
  const biggest = wins
    .filter((m) => !m.walkover && m.pens_for == null)
    .sort((a, b) => margin(b) - margin(a))[0];
  const clean = games.find((m) => m.conceded === 0);
  const first = wins[0];
  let run = 0,
    longest = 0,
    end: Match | undefined;
  for (const m of games) {
    run = result(m) === "L" ? 0 : run + 1;
    if (run > longest) {
      longest = run;
      end = m;
    }
  }
  const milestones: [string, Match | undefined][] = [
    ["First win", first],
    ["First clean sheet", clean],
    ["Biggest win", biggest],
    [
      "Unbeaten run / " + longest + (longest === 1 ? " result" : " results"),
      end,
    ],
  ];
  return (
    <div className="season-marks">
      <h3>{name}</h3>
      {milestones.map(([label, m]) =>
        m ? (
          <button
            className="record-link"
            key={label}
            onClick={() => open(m.id)}
          >
            <span>
              <small>{label}</small>
              <span>
                {day(m.date)} / {m.opponent}
              </span>
            </span>
            <b>{score(m)}</b>
            <ChevronRight size={16} />
          </button>
        ) : null,
      )}
      {!first && !clean && !end && <p>No wins, draws or clean sheets yet.</p>}
    </div>
  );
}

export function Honours({
  data,
  ms,
  open,
  cups,
  title,
}: { cups: Cup[]; title: string } & Props) {
  const [chosen, choose] = useState("");
  const winners = cups
    .filter((t) => t.place === 1)
    .sort((a, b) => b.end.localeCompare(a.end));
  const active = winners.find((t) => t.id === chosen) || winners[0];
  const players = rank(data, ms);
  const completed = ms.filter(hasResult);
  const seasonIds = Array.from(
    new Set(completed.map((m) => m.season)),
  ).reverse();
  return (
    <>
      <section className="cabinet">
        <div>
          <small>IBA UNITED / {title}</small>
          <h1>Honours</h1>
          {active ? (
            <>
              <small>Champions &middot; {day(active.end)}</small>
              <h2>{active.name}</h2>
              <p>
                {[active.location, active.format].filter(Boolean).join(" / ")}
              </p>
              <div className="silverware">
                {winners.map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={active.id === t.id}
                    onClick={() => choose(t.id)}
                  >
                    {t.name} / {t.end.slice(0, 4)}
                  </button>
                ))}
              </div>
              {ms
                .filter((m) => m.tournament === active.id && hasResult(m))
                .map((m) => (
                  <button
                    className="record-link"
                    key={m.id}
                    onClick={() => open(m.id)}
                  >
                    <span>
                      {m.stage || day(m.date)} / {m.opponent}
                    </span>
                    <b>{score(m)}</b>
                    <ChevronRight size={16} />
                  </button>
                ))}
            </>
          ) : (
            <p>
              No titles recorded for this selection. First-place finishes appear
              here.
            </p>
          )}
        </div>
        {active ? (
          <CupModel />
        ) : (
          <img className="ghost-crest" alt="" src="/iba-united.svg" />
        )}
      </section>
      <div className="award-grid">
        {(["goals", "awards", "apps"] as const).map((key, i) => {
          const best = Math.max(0, ...players.map((p) => p[key])),
            Icon = [Medal, Star, Award][i];
          return (
            <section key={key}>
              <Icon aria-hidden />
              <small>
                {["Golden Boot", "Man of the Match", "Most appearances"][i]}
              </small>
              <h3>
                {best
                  ? players
                      .filter((p) => p[key] === best)
                      .map((p) => p.name)
                      .join(", ")
                  : "Awaiting results"}
              </h3>
              {best > 0 && (
                <p>
                  {best} {["goal", "award", "appearance"][i]}
                  {best === 1 ? "" : "s"}
                </p>
              )}
            </section>
          );
        })}
      </div>
      <section>
        <h2>Season milestones</h2>
        <p>
          Based on results in the current selection. Walkovers count toward wins
          and unbeaten runs.
        </p>
        {!seasonIds.length && <p>Record a result to start the timeline.</p>}
        {seasonIds.map((id) => (
          <SeasonRecords
            key={id}
            name={data.seasons.find((s) => s.id === id)?.name || "Season"}
            games={completed.filter((m) => m.season === id)}
            open={open}
          />
        ))}
      </section>
    </>
  );
}

export function History({ data, ms, open }: Props) {
  const [group, by] = useState<
    "season" | "opponent" | "tournament" | "formation"
  >("season");
  const groups = new Map<string, Match[]>();
  for (const m of ms) {
    if (!hasResult(m) || (group === "formation" && m.walkover)) continue;
    const key =
      group === "opponent" ? m.opponent.trim().toLowerCase() : m[group] || "";
    const games = groups.get(key) || [];
    games.push(m);
    groups.set(key, games);
  }
  return (
    <section className="history">
      <div className="between">
        <h2>Results by</h2>
        <select
          aria-label="Group results by"
          value={group}
          onChange={(e) => by(e.target.value as typeof group)}
        >
          {["season", "opponent", "tournament", "formation"].map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      <p>
        Expand a row for match reports.{" "}
        {group === "formation"
          ? "Walkovers are excluded."
          : "Walkovers count as wins."}
      </p>
      {!groups.size && <p>No results in this selection.</p>}
      {Array.from(groups)
        .reverse()
        .map(([key, games]) => {
          const s = stats(games),
            formation = decodeFormation(key);
          const name =
            group === "season"
              ? data.seasons.find((t) => t.id === key)?.name
              : group === "tournament"
                ? data.tournaments.find((t) => t.id === key)?.name || "Friendly"
                : group === "formation"
                  ? formation.format +
                    " / " +
                    (formation.shape || "Unspecified")
                  : games[0].opponent;
          return (
            <details key={group + key}>
              <summary>
                <span>
                  {name}
                  <small>
                    {s.w}W &middot; {s.d}D &middot; {s.l}L
                  </small>
                </span>
                <span className="split-bar" aria-hidden>
                  {[s.w, s.d, s.l].map((n, i) => (
                    <i key={i} style={{ flex: n }} />
                  ))}
                </span>
                <b>{s.pct} wins</b>
              </summary>
              <p>
                {s.gf} scored / {s.ga} conceded / {s.gd > 0 ? "+" : ""}
                {s.gd} GD / {s.cs} clean sheets
              </p>
              {games
                .slice()
                .reverse()
                .map((m) => (
                  <button
                    key={m.id}
                    className="record-link"
                    onClick={() => open(m.id)}
                  >
                    <span>
                      {day(m.date)} / {m.opponent}
                    </span>
                    <b>{score(m)}</b>
                    <ChevronRight size={16} />
                  </button>
                ))}
            </details>
          );
        })}
    </section>
  );
}

import {
  AreaChart,
  Area,
  CartesianGrid,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import {
  CalendarDays,
  Flag,
  Goal,
  Trophy,
  ShieldCheck,
  ArrowUpRight,
  Medal,
  ChartNoAxesCombined,
} from "lucide-react";
import { Match, State, rank, stats, result, day, hasResult } from "./data";
import { useState } from "react";
import { Stadium } from "./stadium";
import { Meter } from "./experience";
export function Overview({
  data,
  ms,
  title,
  go,
  onReport,
}: {
  data: State;
  ms: Match[];
  title: string;
  onReport: (id: string) => void;
  go: (s: string) => void;
}) {
  const [mode, setMode] = useState("Goals");
  const [picked, pick] = useState("");
  const selected = ms.find((m) => m.id === picked);
  const played = ms.filter(hasResult),
    fixture = ms.find((m) => !hasResult(m)),
    s = stats(ms),
    players = rank(data, ms);
  const latest = played.at(-1);
  const chart = played
    .filter((m) => mode === "Points" || !m.walkover)
    .slice(-10)
    .map((m) => ({
      name: m.opponent,
      For: m.scored,
      Against: m.conceded,
      Points: result(m) == "W" ? 3 : result(m) == "D" ? 1 : 0,
    }));
  const cups = data.tournaments.filter((t) =>
    played.some((m) => m.tournament === t.id),
  );
  return (
    <>
      <section className="hero club-hero">
        <Stadium />
        <div className="hero-copy">
          <small>
            <i /> <span>Season overview</span> / {title}
          </small>
          <h1>
            IBA <span>UNITED</span>
          </h1>
          <div className="form-strip">
            Recent form
            {played.length ? (
              played.slice(-5).map((m) => (
                <button
                  key={m.id}
                  aria-pressed={picked === m.id}
                  onClick={() => pick(picked === m.id ? "" : m.id)}
                  aria-label={
                    day(m.date) +
                    " vs " +
                    m.opponent +
                    ", " +
                    (m.walkover
                      ? "walkover win"
                      : m.scored + " to " + m.conceded)
                  }
                >
                  <b className={result(m)}>{result(m)}</b>
                </button>
              ))
            ) : (
              <span>Awaiting first result</span>
            )}
          </div>
          {selected && (
            <div className="score-detail" role="status">
              {day(selected.date)} &middot;{" "}
              {selected.walkover
                ? "Walkover win"
                : selected.scored + " - " + selected.conceded}{" "}
              vs {selected.opponent}
            </div>
          )}
          {!!ms.length && (
            <Meter
              value={played.length}
              total={ms.length}
              label="Recorded results"
            />
          )}
        </div>
      </section>
      <div className="scoreboard">
        {[latest, fixture].map((m, i) => (
          <button
            key={i}
            onClick={() => (m && !m.walkover ? onReport(m.id) : go("Matches"))}
          >
            <small>
              {i ? "Next fixture" : "Latest result"}{" "}
              {m && <> / {day(m.date)}</>}
            </small>
            <div>
              <strong>
                {m
                  ? "vs " + m.opponent
                  : i
                    ? "No fixture scheduled"
                    : "Awaiting first result"}
              </strong>
              {m && !i ? (
                <b>
                  {m.walkover
                    ? "Walkover win"
                    : m.scored + " \u2013 " + m.conceded}
                </b>
              ) : (
                <ArrowUpRight />
              )}
            </div>
            {m && (
              <span>
                {[
                  data.tournaments.find((t) => t.id === m.tournament)?.name ||
                    "Friendly",
                  m.stage,
                  m.venue,
                ]
                  .filter(Boolean)
                  .join(" / ")}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="metrics">
        {(
          [
            [
              CalendarDays,
              played.some((m) => m.walkover)
                ? "Match results"
                : "Matches played",
              s.n,
              s.w + "W   " + s.d + "D   " + s.l + "L",
            ],
            [Flag, "Win rate", s.pct, s.w + (s.w === 1 ? " win" : " wins")],
            [
              Goal,
              "Goals scored",
              s.gf,
              (s.gd > 0 ? "+" : "") + s.gd + " goal difference",
            ],
            [ShieldCheck, "Clean sheets", s.cs, s.ga + " conceded"],
          ] as const
        ).map(([Icon, label, n, detail]) => (
          <section key={label} className="stat">
            <div className="between">
              {label}
              <Icon size={18} />
            </div>
            <strong key={n}>{n}</strong>
            <span>{detail}</span>
          </section>
        ))}
      </div>
      <div className="columns">
        <section>
          <div className="between">
            <h2>
              <ChartNoAxesCombined />
              Performance
            </h2>
            <div className="switcher" role="group" aria-label="Chart metric">
              {["Goals", "Points"].map((option) => (
                <button
                  key={option}
                  aria-pressed={mode === option}
                  onClick={() => setMode(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <p className="legend">
            {mode === "Goals" ? (
              <>
                <span>Goals for</span>
                <span>Goals against</span>
              </>
            ) : (
              <span>Points per match</span>
            )}
            Last 10 matches
          </p>
          <div className="plot" key={mode}>
            {chart.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chart}
                  margin={{ top: 8, right: 18, left: 2, bottom: 4 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "var(--muted)" }}
                    fontSize={11}
                  />
                  <YAxis
                    tick={{ fill: "var(--muted)" }}
                    width={26}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--panel)",
                      borderColor: "var(--line)",
                    }}
                  />
                  {(mode == "Goals" ? ["For", "Against"] : ["Points"]).map(
                    (k, i) => (
                      <Area
                        key={k}
                        isAnimationActive={false}
                        type="linear"
                        dot
                        dataKey={k}
                        strokeDasharray={i ? "6 4" : undefined}
                        strokeWidth={2.5}
                        stroke={i ? "var(--second)" : "var(--green)"}
                        fill={i ? "var(--second)" : "var(--green)"}
                        fillOpacity={0.09}
                      />
                    ),
                  )}
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty gridlines">
                <ChartNoAxesCombined size={36} />
                Your chart starts with the first result.
                <button onClick={() => go("Matches")}>Open match centre</button>
              </div>
            )}
          </div>
        </section>
        <div className="stack">
          <section className="ticket">
            <div className="between">
              <h2>Match archive</h2>
              <button aria-label="View fixtures" onClick={() => go("Matches")}>
                <ArrowUpRight />
              </button>
            </div>
            {played.length ? (
              <div className="timeline">
                {played
                  .slice(-5)
                  .reverse()
                  .map((m) => (
                    <button
                      key={m.id}
                      onClick={() =>
                        m.walkover ? go("Matches") : onReport(m.id)
                      }
                    >
                      <b className={result(m)}>{result(m)}</b>
                      <span>{m.opponent}</span>
                      <strong>
                        {m.walkover
                          ? "W/O"
                          : m.scored + " \u2013 " + m.conceded}
                      </strong>
                    </button>
                  ))}
              </div>
            ) : (
              <p>No results recorded yet.</p>
            )}
          </section>
          <section>
            <h2>
              <Trophy />
              Tournaments
            </h2>
            <div className="flex gap-10">
              <div>
                <strong>{cups.length}</strong> Played
              </div>
              <div>
                <strong>{cups.filter((t) => t.place === 1).length}</strong> Won
              </div>
            </div>
          </section>
        </div>
      </div>
      <div className="columns even">
        {(["goals", "awards"] as const).map((k) => (
          <section key={k}>
            <h2>
              <Medal />
              {k == "goals" ? "Top goalscorers" : "Man of the Match"}
            </h2>
            {players.some((p) => p[k]) ? (
              players
                .filter((p) => p[k])
                .sort((a, b) => b[k] - a[k])
                .slice(0, 5)
                .map((p) => (
                  <div className="row leader" key={p.id}>
                    {p.name}
                    <span className="bar">
                      <span
                        style={{
                          transform:
                            "scaleX(" +
                            p[k] / Math.max(...players.map((x) => x[k])) +
                            ")",
                        }}
                      />
                    </span>
                    <b>{p[k]}</b>
                  </div>
                ))
            ) : (
              <p>No {k} recorded yet</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

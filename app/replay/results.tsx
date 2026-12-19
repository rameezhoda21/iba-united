"use client";
// The first goal by each scorer determines entrance order. Three players per
// scene keeps mobile GPUs bounded. All events remain available below the scene.
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ScanFace,
  FlipHorizontal2,
  Maximize,
  X,
  MapPin,
  CalendarDays,
  Goal,
  Star,
} from "lucide-react";
import {
  dateLabel,
  scoreLabel,
  summary,
  type Footballer,
  type Game,
  type PhotoSource,
  type Feed,
} from "./model";
import "./results.css";

type StageProps = {
  players: Footballer[];
  resolve?: PhotoSource;
  walk?: boolean;
  goals?: Map<string, number>;
  title: string;
};
function FigureLayer({
  players,
  resolve,
  walk,
  done,
  closeUp,
  back,
}: {
  players: Footballer[];
  resolve?: PhotoSource;
  walk: boolean;
  done: () => void;
  closeUp: boolean;
  back: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [fallback, fail] = useState(false);
  const callback = useRef(done);
  useEffect(() => {
    callback.current = done;
  }, [done]);
  useEffect(() => {
    let disposed = false,
      release: (() => void) | undefined;
    function unavailable() {
      if (!disposed) {
        fail(true);
        callback.current();
      }
    }
    import("./engine")
      .then(({ start }) => {
        if (!disposed && canvas.current)
          release = start(
            canvas.current,
            players,
            walk,
            resolve,
            () => callback.current(),
            unavailable,
            closeUp,
            back,
          );
      })
      .catch(unavailable);
    return () => {
      disposed = true;
      release?.();
    };
    // Parent keys this layer by the complete displayed player set and replay ID.
  }, []);
  return fallback ? (
    <div
      className="mr-fallback"
      role="img"
      aria-label="3D unavailable. Showing player cards."
    >
      {players.map((p) => (
        <div key={p.id}>
          <span>{p.number ?? p.name.charAt(0)}</span>
        </div>
      ))}
    </div>
  ) : (
    <canvas aria-hidden="true" ref={canvas} />
  );
}

export function Stage({
  players,
  walk = false,
  goals,
  resolve,
  title,
}: StageProps) {
  const [back, turn] = useState(false);
  const [closeUp, zoom] = useState(!walk);
  const [offset, setPage] = useState(0),
    [run, replay] = useState(0),
    [complete, finish] = useState(false);
  const pages = Math.ceil(players.length / 3),
    page = Math.min(offset, Math.max(0, pages - 1));
  const subset = players.slice(page * 3, page * 3 + 3);
  function jump(n: number) {
    finish(false);
    setPage(n);
    replay((k) => k + 1);
  }
  const identity = JSON.stringify([
    run,
    back,
    closeUp,
    walk,
    subset.map(({ id, name, number, photo, skin, kit }) => [
      id,
      name,
      number,
      photo,
      skin,
      kit,
    ]),
  ]);
  if (!players.length)
    return <p className="mr-none">No players recorded yet.</p>;
  return (
    <section className="mr-stage" aria-label={title}>
      <div className="mr-bar">
        <h3>
          {title} <span>{players.length}</span>
        </h3>
        <div>
          <button
            aria-label={closeUp ? "Full body" : "Close-up"}
            title={closeUp ? "Full body" : "Close-up"}
            onClick={() => zoom(!closeUp)}
          >
            {closeUp ? <Maximize size={17} /> : <ScanFace size={17} />}
          </button>
          {subset.some((p) => p.team === "IBA UNITED") && (
            <button
              title={back ? "Show front" : "Show back"}
              aria-label={back ? "Show front" : "Show back"}
              onClick={() => turn(!back)}
            >
              <FlipHorizontal2 size={17} />
            </button>
          )}
          {walk && (
            <button
              aria-label="Replay walk-in"
              title="Replay walk-in"
              onClick={() => {
                turn(false);
                zoom(false);
                jump(page);
              }}
            >
              <RotateCcw size={16} />
            </button>
          )}
          {pages > 1 && (
            <>
              <button
                aria-label="Previous players"
                disabled={!page}
                onClick={() => jump(page - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span aria-live="polite">
                {page + 1} / {pages}
              </span>
              <button
                aria-label="Next players"
                disabled={page + 1 === pages}
                onClick={() => jump(page + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </>
          )}
        </div>
      </div>
      <div className={closeUp ? "mr-ground mr-close" : "mr-ground"}>
        <FigureLayer
          key={identity}
          players={subset}
          resolve={resolve}
          closeUp={closeUp}
          back={back}
          walk={walk && !closeUp && !back}
          done={() => finish(true)}
        />
      </div>
      {!walk && subset.length === 1 && (
        <label className="turntable" key={identity}>
          Rotate player
          <input
            aria-label="Rotate player"
            type="range"
            min="-180"
            max="180"
            step="5"
            defaultValue="0"
          />
        </label>
      )}
      <div className="mr-captions">
        {[...subset].reverse().map((p) => (
          <div key={p.id}>
            <b>{p.name}</b>
            <span>
              {goals
                ? (goals.get(p.id) ?? 0) +
                  " goal" +
                  (goals.get(p.id) === 1 ? "" : "s")
                : [p.position, p.number != null ? "#" + p.number : ""]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
            <small>{p.team}</small>
          </div>
        ))}
      </div>
      {walk && complete && page + 1 < pages && (
        <button className="mr-more" onClick={() => jump(page + 1)}>
          Next scorers <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
export function Report({
  photo,
  match: m,
  players,
  resolve,
  close,
}: {
  photo?: React.ReactNode;
  match: Game;
  players: Footballer[];
  resolve?: PhotoSource;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { goals, index, scorers, lineup } = summary(m, players);
  const winner =
    m.score && m.motm ? lineup.find((p) => p.id === m.motm) : undefined;
  const [view, setView] = useState(scorers.length ? "Scorers" : "Lineup");
  const spotlight = view === "MOTM" && winner;
  const squad = view === "Lineup";
  const views = [
    ...(scorers.length ? ["Scorers"] : []),
    ...(lineup.length ? ["Lineup"] : []),
    ...(winner ? ["MOTM"] : []),
  ];
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const facts = [
    ["Format", m.format ?? "11-a-side"],
    ["Type", m.type],
    ["Competition", m.competition],
    ["Round", m.round],
    ["Venue", m.venue],
    ["Location", m.city],
    ["Kickoff", [dateLabel(m.date), m.time].filter(Boolean).join(" · ")],
    ["Attendance", m.attendance?.toLocaleString("en-GB")],
    ["Referee", m.referee],
    ["Formation", m.formation],
  ];
  return (
    <dialog
      className="mr-report"
      ref={dialog}
      aria-labelledby="mr-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <article>
        <div className="mr-bar">
          <h2 id="mr-title">{m.competition || m.type || "Match details"}</h2>
          <button aria-label="Close match details" autoFocus onClick={close}>
            <X size={20} />
          </button>
        </div>
        <div className="broadcast">
          <div className="broadcast-line">
            {[m.round, dateLabel(m.date), m.venue].filter(Boolean).join(" / ")}
          </div>
          <div className="mr-score">
            <span>{m.home}</span>
            <div>
              <small>
                {m.walkover ? "Awarded win" : m.score ? "Full time" : "Fixture"}
              </small>
              <strong>{m.walkover ? "W/O" : scoreLabel(m)}</strong>
              {m.penalties && (
                <small className="shootout-result">
                  {m.penalties[0] > m.penalties[1] ? "Won" : "Lost"}{" "}
                  {m.penalties.join(" \u2013 ")} on pens
                </small>
              )}
            </div>
            <span>{m.away}</span>
          </div>
          {m.walkover && (
            <p>IBA UNITED won by walkover. The match was not played.</p>
          )}
        </div>
        {!m.walkover && views.length > 1 && (
          <div className="mr-tabs">
            {views.map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === "MOTM" && <Star size={14} />}
                {v}
              </button>
            ))}
          </div>
        )}
        {!m.walkover && spotlight ? (
          <div className="award-stage">
            <Stage
              key={winner.id}
              players={[winner]}
              title="Man of the Match"
              resolve={resolve}
            />
            <div className="award-title" role="status">
              <Star size={24} fill="currentColor" />
              <span>
                <small>Man of the Match</small>
                <b>{winner.name}</b>
              </span>
              <span>
                {winner.position}
                {winner.number != null ? " / #" + winner.number : ""}
              </span>
            </div>
          </div>
        ) : !m.walkover && (scorers.length || lineup.length) ? (
          <Stage
            key={view}
            title={squad ? "Match squad" : "On the scoresheet"}
            players={squad ? lineup : scorers}
            walk={!squad}
            goals={squad ? undefined : goals}
            resolve={resolve}
          />
        ) : null}
        {winner && !spotlight && !m.walkover && (
          <button
            className="mr-star reveal-star"
            onClick={() => {
              setView("MOTM");
              dialog.current?.scrollTo({ top: 0 });
            }}
          >
            <Star size={16} />
            Player of the match <b>{winner.name}</b>
            <ChevronRight size={16} />
          </button>
        )}
        {photo}
        <div className="mr-lower">
          <div>
            <h3>Key events</h3>
            {m.events?.length ? (
              <ol>
                {m.events.map((e, i) => {
                  const player = e.scorerId ? index.get(e.scorerId) : undefined;
                  return (
                    <li key={i}>
                      <time>{e.minute == null ? "—" : e.minute + "′"}</time>
                      <div>
                        <b>
                          {player?.name ||
                            e.detail ||
                            (e.scorerId ? "Unknown player" : e.type)}
                        </b>
                        <span>
                          {[
                            e.type +
                              (e.count && e.count > 1 ? " × " + e.count : ""),
                            e.team || player?.team,
                            player && e.detail,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </div>
                      {e.type.toLowerCase() === "goal" && <Goal size={17} />}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p>
                {m.walkover
                  ? "No on-field events."
                  : m.score
                    ? "No events recorded."
                    : "Events will appear after kickoff."}
              </p>
            )}
          </div>
          <div>
            <h3>Match facts</h3>
            <dl>
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </article>
    </dialog>
  );
}
export function MatchRoom({ feed }: { feed: Feed }) {
  const [match, open] = useState<Game>();
  const [filter, choose] = useState("All formats");
  const games = feed.matches.filter(
    (m) => filter === "All formats" || (m.format ?? "11-a-side") === filter,
  );
  return (
    <div className="mr-demo">
      <div className="mr-shell">
        <div className="mr-mast">
          <img src="/iba-united.svg" width="46" alt="" />
          IBA UNITED <span>Demo data</span>
        </div>
        <small>Club archive</small>
        <h1>
          Match room<span>.</span>
        </h1>
        <div className="mr-grid">
          <div>
            <h2>
              Results <span>{games.length}</span>
            </h2>
            <div
              className="mr-tabs mr-formats"
              role="group"
              aria-label="Match format"
            >
              {["All formats", "11-a-side", "10-a-side", "Futsal"].map((f) => (
                <button
                  key={f}
                  aria-pressed={filter === f}
                  onClick={() => choose(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            {!games.length && <p>No matches in this format.</p>}
            {games.map((m) => (
              <button className="mr-result" key={m.id} onClick={() => open(m)}>
                <span className="mr-bar">
                  <small>
                    {m.format ?? "11-a-side"} /{" "}
                    {m.competition || m.type || "Match"}
                    {m.round ? " / " + m.round : ""}
                  </small>
                  <ArrowUpRight size={19} />
                </span>
                <span className="mr-teams">
                  <span>{m.home}</span>
                  <b>{scoreLabel(m)}</b>
                  <span>{m.away}</span>
                </span>
                <span className="mr-foot">
                  <CalendarDays size={14} />
                  {dateLabel(m.date)} {m.time}
                  <MapPin size={14} />
                  {[m.venue, m.city].filter(Boolean).join(", ") ||
                    "Venue pending"}
                </span>
              </button>
            ))}
          </div>
          <div>
            <h2>
              Players <span>{feed.players.length}</span>
            </h2>
            {!match ? (
              <Stage players={feed.players} title="Team roster" />
            ) : (
              <div className="mr-placeholder" />
            )}
          </div>
        </div>
        {match && (
          <Report
            match={match}
            players={feed.players}
            close={() => open(undefined)}
          />
        )}
      </div>
    </div>
  );
}

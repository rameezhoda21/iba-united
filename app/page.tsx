"use client";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Trophy,
  ChartColumn,
  ClipboardList,
  Waypoints,
  LogOut,
  Plus,
  X,
  RefreshCw,
  ChevronRight,
  CalendarRange,
  Menu,
  SlidersHorizontal,
  Ellipsis,
} from "lucide-react";
import { Button } from "../components/ui/button";
import {
  State,
  db,
  request,
  day,
  rank,
  result,
  hasResult,
  matchScore,
  today,
  Player,
} from "./data";
import { Editor, Item } from "./editor";
import { Overview } from "./overview";
import { Stadium } from "./stadium";
import { ThemePicker, Notice, Sheet } from "./experience";
import { Analytics, Lineup } from "./tools";
import { decodeFormation } from "./formats";
import type { MatchFormat } from "./replay/model";
import { Squad } from "./squad";
import { Award, Clapperboard, Expand, X as ClosePhoto } from "lucide-react";
import { Stage, Report } from "./replay/results";
import { Honours } from "./records";
import { Journey } from "./journey";
import { game, roster, resolvePhoto } from "./replay/adapter";
const links = {
  Overview: LayoutDashboard,
  Matches: CalendarDays,
  Replay: Clapperboard,
  Squad: Users,
  Tournaments: Trophy,
  Seasons: CalendarRange,
  Statistics: ChartColumn,
  Honours: Award,
  Lineup: Waypoints,
  Training: ClipboardList,
};
const shortcuts = ["Overview", "Matches", "Squad", "Statistics"] as const;
const brand = (
  <div className="brand">
    <img src="/iba-united.svg" width="52" height="61" alt="" />
    <strong>IBA UNITED</strong>
  </div>
);
export default function Home() {
  const [data, set] = useState<State | null>(),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [signup, join] = useState(false),
    [tab, page] = useState("Overview"),
    [sid, season] = useState(""),
    [tid, cup] = useState(""),
    [modal, open] = useState<{ kind: string; item?: Item }>(),
    [menu, toggle] = useState(false);
  const [filters, showFilters] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [formatFilter, filterFormat] = useState<MatchFormat | "">("");
  const [reportId, showReport] = useState("");
  const [notice, notify] = useState<{ id: number; message: string }>();
  useEffect(() => {
    if (!menu) return;
    const trigger = opener.current;
    document.querySelector<HTMLButtonElement>("aside .selected")?.focus();
    const hide = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    const desktop = window.matchMedia("(min-width: 1081px)");
    const onResize = () => {
      if (desktop.matches) toggle(false);
    };
    desktop.addEventListener("change", onResize);
    window.addEventListener("keydown", hide);
    return () => {
      desktop.removeEventListener("change", onResize);
      window.removeEventListener("keydown", hide);
      trigger?.focus();
    };
  }, [menu]);
  function go(s: string) {
    showFilters(false);
    page(s);
    toggle(false);
    err("");
    window.scrollTo(0, 0);
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    err("");
    try {
      await fn();
    } catch (e) {
      err((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    set(await request("state"));
  }
  useEffect(() => {
    run(refresh);
  }, []);
  const guest = data?.user.role === "guest";
  const account = guest ? undefined : data?.user?.status;
  useEffect(() => {
    if (!db || !account) return;
    const client = db;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const fresh = await request("state");
          if (!stopped) set(fresh);
        } catch {
          if (!stopped) err("Live update failed. Use Refresh to retry.");
        }
      }, 350);
    };
    const channel = client
      .channel("footballiq:updates", { config: { private: true } })
      .on("broadcast", { event: "refresh" }, update)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") update();
      });
    return () => {
      stopped = true;
      clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [account]);
  function save(path: string, body: unknown) {
    run(async () => {
      const id = await request(path, body);
      if (path === "matches" && formatFilter)
        filterFormat(
          decodeFormation((body as { formation: string }).formation).format,
        );
      if (path == "seasons") {
        season(id);
        cup("");
      }
      await refresh();
      open(undefined);
      notify({
        id: Date.now(),
        message: path.endsWith("/remove")
          ? "Fixture removed"
          : path === "matches"
            ? "Match saved"
            : path === "availability"
              ? "Availability updated"
              : path.startsWith("players/")
                ? "Squad updated"
                : "Changes saved",
      });
    });
  }
  function logout() {
    run(async () => {
      if (db) await db.auth.signOut();
      localStorage.removeItem("fiq");
      toggle(false);
      showReport("");
      filterFormat("");
      set(undefined);
      season("");
      cup("");
      go("Overview");
      join(false);
      await refresh();
    });
  }
  const alert = error && <p role="alert">{error}</p>;
  if (data === undefined)
    return (
      <main className="opening">
        {brand}
        {error ? (
          <>
            {alert}
            <Button disabled={busy} onClick={() => run(refresh)}>
              {busy ? "Connecting..." : "Retry"}
            </Button>
          </>
        ) : (
          <>
            <div role="status">Loading club records</div>
            <div className="skeleton" aria-hidden="true">
              <div />
              <div />
              <div />
              <div />
              <div />
            </div>
          </>
        )}
      </main>
    );
  if (!data || data.user.status !== "active")
    return (
      <div className="auth">
        <ThemePicker />
        <section>
          <div className="hero">
            <Stadium />
            {brand}
            <div className="poster">
              <small>Football club</small>
              <div>
                IBA
                <br />
                UNITED
              </div>
            </div>
          </div>
          <div className="pad" key={String(signup) + account}>
            {!data ? (
              <>
                <button
                  className="textlink"
                  disabled={busy}
                  onClick={() => {
                    join(false);
                    set(undefined);
                    run(refresh);
                  }}
                >
                  Back to club
                </button>
                <br />
                <small>TEAM ACCESS</small>
                <h1>{signup ? "Join your team" : "Welcome back"}</h1>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget),
                      credentials = {
                        email: String(f.get("email")),
                        password: String(f.get("password")),
                      };
                    run(async () => {
                      if (db) {
                        const { error, data } = signup
                          ? await db.auth.signUp(credentials)
                          : await db.auth.signInWithPassword(credentials);
                        if (error) throw error;
                        if (!data.session) {
                          join(false);
                          err("Check your email to confirm your account.");
                          return;
                        }
                      } else
                        localStorage.setItem(
                          "fiq",
                          (await request("login", { ...credentials, signup }))
                            .token,
                        );
                      await refresh();
                    });
                  }}
                >
                  <label>
                    Email
                    <input
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      name="password"
                      minLength={8}
                      required
                      autoComplete={
                        signup ? "new-password" : "current-password"
                      }
                    />
                  </label>
                  <Button disabled={busy}>
                    {signup ? "Create account" : "Sign in"}
                    <ChevronRight size={16} />
                  </Button>
                </form>
                <button
                  className="textlink"
                  onClick={() => {
                    join(!signup);
                    err("");
                  }}
                >
                  {signup
                    ? "Already registered? Sign in"
                    : "New player? Register"}
                </button>
              </>
            ) : (
              <>
                <h2>
                  {data.user.status == "new"
                    ? "Your player profile"
                    : data.user.status == "pending"
                      ? "Awaiting captain approval"
                      : "Account archived"}
                </h2>
                {data.user.status == "new" ? (
                  <Editor
                    kind="Profile"
                    data={data}
                    save={save}
                    busy={busy}
                    season=""
                    cup=""
                  />
                ) : (
                  <Button onClick={() => run(refresh)}>Check status</Button>
                )}{" "}
                <Button variant="ghost" onClick={logout}>
                  Sign out
                </Button>
              </>
            )}
            {alert}
          </div>
        </section>
      </div>
    );
  const admin = data.user.role == "captain",
    active = data.players.filter((p) => p.status == "active"),
    pending = data.players.filter((p) => p.status == "pending"),
    cups = data.tournaments.filter((t) => !sid || t.season == sid),
    ms = data.matches
      .filter(
        (m) =>
          (!formatFilter ||
            decodeFormation(m.formation || "").format === formatFilter) &&
          (!sid || m.season == sid) &&
          (!tid || m.tournament == tid),
      )
      .sort((a, b) => a.date.localeCompare(b.date)),
    players = rank(data, ms);
  const edit = (kind: string, item?: Item) => {
    err("");
    open({ kind, item });
  };
  const action = (kind: string, item?: Item, label?: string) =>
    admin && (
      <Button
        variant={item ? "outline" : "default"}
        onClick={() => edit(kind, item)}
      >
        {!item && <Plus size={16} />}
        {label || (item ? "Edit" : "Add " + kind.toLowerCase())}
      </Button>
    );
  const title =
    cups.find((t) => t.id === tid)?.name ||
    data.seasons.find((s) => s.id === sid)?.name ||
    "All time";
  const playerName = (id: string | null) =>
    data.players.find((p) => p.id === id)?.name;
  const report = data.matches.find((m) => m.id === reportId);
  const profile = players.find((p) => p.id === modal?.item?.id);
  return (
    <>
      <aside id="club-nav" className={menu ? "show" : ""}>
        {brand}
        <small>Club menu</small>
        {Object.entries(links)
          .filter(([key]) => !guest || key !== "Training")
          .map(([key, Icon]) => (
            <button
              key={key}
              aria-current={tab === key ? "page" : undefined}
              className={tab === key ? "selected" : ""}
              onClick={() => go(key)}
            >
              <Icon />
              {key}
              {key == "Squad" && !!pending.length && <b>{pending.length}</b>}
            </button>
          ))}
        {!guest && (
          <div className="account">
            <div className="avatar">
              {admin ? "C" : playerName(data.user.player)?.[0]}
            </div>
            <div>
              {admin ? "Captain" : playerName(data.user.player)}
              <p>{admin ? "Administrator" : "Player"}</p>
            </div>
            <button aria-label="Sign out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        )}
      </aside>
      {menu && (
        <button
          aria-label="Close menu"
          className="scrim"
          onClick={() => toggle(false)}
        />
      )}
      <main className="club-main" inert={menu} aria-busy={busy}>
        {busy && (
          <div
            className="progress-line"
            role="status"
            aria-label="Updating club records"
          />
        )}
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="club-nav"
            onClick={(e) => {
              opener.current = e.currentTarget;
              toggle(true);
            }}
          >
            <Menu />
          </button>
          <h2>
            <img
              className="mobile"
              src="/iba-united.svg"
              alt="IBA UNITED"
              width="29"
              height="34"
            />
            {tab}
          </h2>
          {guest && (
            <Button
              className="guest-login"
              onClick={() => {
                err("");
                join(false);
                set(null);
                window.scrollTo(0, 0);
              }}
            >
              Sign in
            </Button>
          )}
          <ThemePicker />
          <button
            disabled={busy}
            className={busy ? "refresh working" : "refresh"}
            title="Refresh"
            aria-label="Refresh"
            onClick={() =>
              run(async () => {
                await refresh();
                notify({ id: Date.now(), message: "Team refreshed" });
              })
            }
          >
            <RefreshCw size={16} />
          </button>
          <button
            className="filters-toggle"
            aria-controls="club-filters"
            aria-expanded={filters}
            onClick={() => showFilters(!filters)}
          >
            <SlidersHorizontal size={16} />
            <span>
              {[title, formatFilter].filter(Boolean).join(" / ")}
            </span>{" "}
            <b>{filters ? "Done" : "Filters"}</b>
          </button>
          <div className="club-filters" id="club-filters" data-open={filters}>
            <select
              aria-label="Season filter"
              value={sid}
              onChange={(e) => {
                season(e.target.value);
                cup("");
              }}
            >
              <option value="">All seasons</option>
              {data.seasons.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                  {s.archived ? " · Archived" : ""}
                </option>
              ))}
            </select>
            {[
              "Overview",
              "Statistics",
              "Matches",
              "Squad",
              "Replay",
              "Honours",
            ].includes(tab) && (
              <select
                aria-label="Tournament filter"
                value={tid}
                onChange={(e) => cup(e.target.value)}
              >
                <option value="">All competitions</option>
                {cups.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            {[
              "Overview",
              "Matches",
              "Statistics",
              "Squad",
              "Replay",
              "Honours",
            ].includes(tab) && (
              <select
                aria-label="Format filter"
                value={formatFilter}
                onChange={(e) =>
                  filterFormat(e.target.value as MatchFormat | "")
                }
              >
                <option value="">All formats</option>
                <option>11-a-side</option>
                <option>10-a-side</option>
                <option>Futsal</option>
              </select>
            )}
          </div>
          {tab == "Overview" &&
            (data.seasons.length
              ? action("Result", undefined, "Record match")
              : action("Season"))}
        </header>
        {notice && <Notice key={notice.id} message={notice.message} />}
        {!modal && alert}
        <div key={tab} className="view" aria-label={tab} role="region">
          {tab == "Overview" && (
            <Overview
              data={data}
              ms={ms.filter((m) => hasResult(m) || m.date >= today())}
              title={title}
              go={go}
              onReport={showReport}
            />
          )}
          {tab === "Replay" && (
            <section className="archive">
              <small>IBA United / Match archive</small>
              <h1>Replay</h1>
              {!ms.some((m) => m.scored !== null) && (
                <p>Record a played match to see its scorers and lineup here.</p>
              )}
              {ms
                .filter((m) => m.scored !== null)
                .reverse()
                .map((m) => (
                  <button
                    className="film"
                    key={m.id}
                    onClick={() => showReport(m.id)}
                  >
                    <Clapperboard />
                    <span>
                      <small>
                        {day(m.date)} &middot;{" "}
                        {cups.find((t) => t.id === m.tournament)?.name ||
                          "Friendly"}
                      </small>
                      <strong>IBA United vs {m.opponent}</strong>
                    </span>
                    <b>{matchScore(m)}</b>
                  </button>
                ))}
            </section>
          )}
          {tab === "Honours" && (
            <Honours
              data={data}
              ms={ms}
              title={title}
              open={showReport}
              cups={cups.filter(
                (t) =>
                  (!tid || tid === t.id) &&
                  (!formatFilter || ms.some((m) => m.tournament === t.id)),
              )}
            />
          )}
          {tab == "Seasons" && (
            <section>
              <div className="between">
                <h2>Season archive</h2>
                {action("Season")}
              </div>
              {data.seasons.map((s) => (
                <div className="row" key={s.id}>
                  {s.name} {s.archived ? " · Archived" : ""}
                  {action("Season", s)}
                </div>
              ))}
            </section>
          )}
          {tab == "Tournaments" && (
            <section>
              <div className="between">
                <h2>Competitions</h2>
                {action("Tournament")}
              </div>
              {!cups.length && <p>No tournaments yet.</p>}
              {cups.map((t) => (
                <div key={t.id}>
                  <TournamentPhoto name={t.name} />
                  <div className="row">
                    <div>
                      <button
                        onClick={() => {
                          filterFormat("");
                          cup(t.id);
                          go("Matches");
                        }}
                      >
                        {t.name} ↗
                      </button>
                      <p>
                        {day(t.start)} – {day(t.end)} · {t.location} ·{" "}
                        {t.format} ·{" "}
                        {t.place ? "Finished #" + t.place : "In progress"}
                      </p>
                    </div>
                    {action("Tournament", t)}
                  </div>
                  <Journey data={data} tournament={t} open={showReport} />
                </div>
              ))}
            </section>
          )}
          {tab == "Matches" && (
            <>
              <div className="between">
                <h2>Match centre</h2>
                {admin && (
                  <div className="match-actions">
                    {["Fixture", "Walkover", "Result"].map((kind) => (
                      <Button
                        key={kind}
                        aria-label={"Add " + kind.toLowerCase()}
                        onClick={() => edit(kind)}
                      >
                        <Plus size={15} />
                        <span>
                          <span className="add-prefix">Add </span>
                          {kind.toLowerCase()}
                        </span>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <TournamentPhoto
                name={cups.find((t) => t.id === tid)?.name ?? ""}
              />
              {!ms.length && <section>No matches in this selection.</section>}
              {[
                ...ms.filter((m) => !m.walkover && m.scored === null),
                ...ms.filter((m) => m.walkover || m.scored !== null).reverse(),
              ].map((m) => (
                <section
                  className="match-card"
                  data-state={
                    m.walkover
                      ? "walkover"
                      : m.scored !== null
                        ? "played"
                        : m.date < today()
                          ? "overdue"
                          : "upcoming"
                  }
                  key={m.id}
                >
                  {matchPhoto(m.id)}
                  <small>
                    {m.walkover
                      ? "Won by walkover"
                      : m.scored !== null
                        ? "Full time"
                        : m.date < today()
                          ? "Result due"
                          : m.date === today()
                            ? "Today"
                            : "Upcoming"}
                  </small>
                  <div className="between">
                    <h2>
                      {hasResult(m) && <b className={result(m)}>{result(m)}</b>}{" "}
                      vs {m.opponent}
                    </h2>
                    <h2>
                      {m.scored !== null
                        ? matchScore(m)
                        : m.walkover
                          ? "Walkover"
                          : "Scheduled"}
                    </h2>
                    {action(
                      m.walkover
                        ? "Walkover"
                        : m.scored === null
                          ? "Fixture"
                          : "Result",
                      m,
                    )}
                  </div>
                  <p>
                    {day(m.date)} · {m.venue ? m.venue + " · " : ""}
                    {cups.find((t) => t.id == m.tournament)?.name ||
                      "Friendly"}{" "}
                    {m.stage} {" / "}{" "}
                    {decodeFormation(m.formation || "").format}{" "}
                    {decodeFormation(m.formation || "").shape}
                  </p>
                  {
                    <button
                      className="mr-open"
                      aria-label={"Match details vs " + m.opponent}
                      onClick={() => showReport(m.id)}
                    >
                      Match details ↗
                    </button>
                  }
                  {admin && !hasResult(m) && (
                    <Button
                      className="relative z-10 ml-3"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove the fixture against ${m.opponent} on ${day(m.date)}? This also removes availability responses and cannot be undone.`,
                          )
                        )
                          save(`matches/${m.id}/remove`, {});
                      }}
                    >
                      Remove fixture
                    </Button>
                  )}
                  {m.walkover ||
                  (guest && m.scored === null) ? null : m.scored === null ? (
                    <details>
                      <summary>Availability</summary>
                      {active.map((p) => {
                        const v = data.availability.find(
                          (a) => a.match == m.id && a.player == p.id,
                        );
                        return (
                          <div className="row" key={p.id}>
                            {p.name} ·{" "}
                            {v
                              ? v.available
                                ? "Available"
                                : "Out"
                              : "Unknown"}
                            {(admin || p.id == data.user.player) && (
                              <div>
                                {[true, false].map((x) => (
                                  <Button
                                    variant="outline"
                                    key={String(x)}
                                    onClick={() =>
                                      save("availability", {
                                        player: p.id,
                                        match: m.id,
                                        available: x,
                                      })
                                    }
                                  >
                                    {x ? "In" : "Out"}
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </details>
                  ) : (
                    <>
                      <em>★ MOTM · {playerName(m.motm)}</em>
                      <p>
                        {data.appearances
                          .filter((a) => a.match === m.id)
                          .map(
                            (a) =>
                              playerName(a.player) +
                              (a.goals ? " (" + a.goals + ")" : ""),
                          )
                          .join(" · ")}
                      </p>
                    </>
                  )}
                </section>
              ))}
            </>
          )}
          {tab == "Squad" && (
            <>
              <div className="between">
                <h2>{active.length} active players</h2>
                {action("Player")}
              </div>
              <Squad
                data={data}
                ranked={players}
                history={(p) => edit("History", p)}
                controls={(p) => (
                  <>
                    {admin && (
                      <div className="between">
                        {action("Player", p)}
                        <Button
                          variant="outline"
                          onClick={() =>
                            save(
                              "players/" +
                                p.id +
                                "/" +
                                (p.status == "active" ? "archived" : "active"),
                              {},
                            )
                          }
                        >
                          {p.status == "pending"
                            ? "Approve"
                            : p.status == "active"
                              ? "Archive"
                              : "Restore"}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              />{" "}
            </>
          )}
          {!guest && tab == "Training" && (
            <section>
              <div className="between">
                <h2>Training attendance</h2>
                {action("Training")}
              </div>
              {data.training
                .filter((t) => !sid || t.season === sid)
                .map((t) => (
                  <div className="row" key={t.id}>
                    <div>
                      {day(t.date)} · {t.venue}
                      <p>
                        {data.attendance
                          .filter((a) => a.session == t.id)
                          .map((a) => playerName(a.player))
                          .join(", ") || "No attendees"}
                      </p>
                    </div>
                    {action("Training", t)}
                  </div>
                ))}
            </section>
          )}
          {tab == "Statistics" && (
            <Analytics data={data} ms={ms} open={showReport} />
          )}
          {tab == "Lineup" && (
            <Lineup
              players={active}
              defaultFormat={formatFilter || "11-a-side"}
            />
          )}
        </div>
        <nav className="quick-nav" aria-label="Quick navigation">
          {shortcuts.map((name, i) => {
            const Icon = links[name];
            return (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                onClick={() => go(name)}
              >
                <Icon size={20} />
                {["Home", "Matches", "Squad", "Stats"][i]}
              </button>
            );
          })}
          <button
            aria-expanded={menu}
            aria-controls="club-nav"
            data-active={!shortcuts.some((s) => s === tab)}
            onClick={(e) => {
              opener.current = e.currentTarget;
              toggle(true);
            }}
          >
            <Ellipsis size={20} />
            More
          </button>
        </nav>
      </main>
      {report && (
        <Report
          photo={matchPhoto(report.id)}
          match={game(data, report)}
          players={roster(data)}
          resolve={resolvePhoto}
          close={() => showReport("")}
        />
      )}
      {modal && (
        <Sheet
          close={() => {
            open(undefined);
            err("");
          }}
        >
          <section>
            <div className="between">
              <h2 id="sheet-title">
                {modal.kind == "History"
                  ? profile?.name
                  : (modal.item ? "Edit " : "Add ") + modal.kind.toLowerCase()}
              </h2>
              <button
                aria-label="Close"
                onClick={() => {
                  open(undefined);
                  err("");
                }}
              >
                <X />
              </button>
            </div>
            {modal.kind == "History" ? (
              <>
                {profile && (
                  <Stage
                    key={profile.id}
                    players={[{ ...profile, team: "IBA UNITED" }]}
                    title="Player view"
                    resolve={resolvePhoto}
                  />
                )}
                <p>
                  {profile?.apps} apps · {profile?.rate} goals per appearance
                </p>
                {ms.map((m) => {
                  const a = data.appearances.find(
                    (a) => a.match === m.id && a.player === profile?.id,
                  );
                  return (
                    a && (
                      <div className="row" key={m.id}>
                        {day(m.date)} · {m.opponent} · {a.goals} goals{" "}
                        {m.motm === a.player ? "★ MOTM" : ""}
                      </div>
                    )
                  );
                })}
              </>
            ) : (
              <Editor
                kind={modal.kind}
                defaultFormat={formatFilter || "11-a-side"}
                item={modal.item}
                season={sid}
                cup={tid}
                data={data}
                save={save}
                busy={busy}
              />
            )}
            {alert}
          </section>
        </Sheet>
      )}
    </>
  );
}

function isAku(name: string) {
  return /\b(?:a[.\s-]*k[.\s-]*u|aga khan university)\b/i.test(name);
}

function matchPhoto(id: string) {
  if (id === "dbd85273-3030-4ed4-b1bd-ca05e81671af") {
    return (
      <TeamPhoto
        src="/folio3-iba-20261008.jpeg"
        label="Folio3 at IBA"
        alt="IBA UNITED squad for the Folio3 friendly at IBA on 8 October 2026"
      />
    );
  }
  if (id === "060ac9a8-b63b-491c-9172-17be8600a9fe") {
    return (
      <TeamPhoto
        src="/ned-20261023.jpeg"
        label="NED at IBA"
        alt="IBA UNITED team at IBA for the NED match on 23 October 2026"
      />
    );
  }
  return id === "8a807371-2b89-4e91-9dbb-68e73c85d828" ? (
    <TeamPhoto
      src="/folio3-madhu-20261204.jpeg"
      label="Folio3 at Madhu"
      alt="IBA UNITED team at Madhu for the Folio3 match on 4 December 2026"
    />
  ) : null;
}
function TournamentPhoto({ name }: { name: string }) {
  if (/\bn[.\s-]*u[.\s-]*s[.\s-]*t\b/i.test(name)) {
    return (
      <TeamPhoto
        label="NUST"
        src="/nust-team.jpeg"
        alt="IBA UNITED squad on the pitch at the NUST tournament"
      />
    );
  }
  if (!isAku(name)) return null;
  return (
    <TeamPhoto
      label="AKU"
      src="/aku-team.jpeg"
      alt="IBA UNITED squad on the pitch at the AKU tournament"
    />
  );
}
function TeamPhoto({
  src,
  label,
  alt,
}: {
  src: string;
  label: string;
  alt: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        className="aku-photo"
        data-team-photo={label}
        aria-label={"Enlarge " + label + " team photo"}
        onClick={() => dialog.current?.showModal()}
      >
        <img src={src} alt={alt} width={960} height={1280} loading="lazy" />
        <span>
          {label} &middot; Team photo <Expand size={15} />
        </span>
      </button>
      <dialog
        className="aku-full"
        ref={dialog}
        aria-label={label + " team photo"}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <img src={src} alt={alt} loading="lazy" />
        <button
          aria-label="Close team photo"
          onClick={() => dialog.current?.close()}
        >
          <ClosePhoto size={20} />
        </button>
      </dialog>
    </>
  );
}

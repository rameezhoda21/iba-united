import { History } from "./records";
import { Meter } from "./experience";
import { useState } from "react";
import { Player, State, Match, rank } from "./data";
import { shapes } from "./formats";
import type { MatchFormat } from "./replay/model";
export function Lineup({
  players,
  defaultFormat,
}: {
  players: Player[];
  defaultFormat: MatchFormat;
}) {
  const [format, choose] = useState(defaultFormat);
  const [boards, update] = useState<
    Record<MatchFormat, { shape: string; slots: string[] }>
  >({
    "11-a-side": { shape: shapes["11-a-side"][0], slots: [] },
    "10-a-side": { shape: shapes["10-a-side"][0], slots: [] },
    Futsal: { shape: shapes.Futsal[0], slots: [] },
  });
  const { shape, slots } = boards[format];
  const size = format === "Futsal" ? 5 : format === "10-a-side" ? 10 : 11;
  const formations = shapes[format];
  function change(shape: string) {
    update({ ...boards, [format]: { shape, slots } });
  }
  function set(slots: string[]) {
    update({ ...boards, [format]: { shape, slots } });
  }
  const [picked, pick] = useState<string>("");
  const [message, announce] = useState("");
  const bench = players.filter((p) => !slots.includes(p.id));
  function place(id: string, k: number) {
    if (!players.some((p) => p.id === id)) return;
    const next = slots.slice(),
      from = next.indexOf(id);
    if (from >= 0) next[from] = next[k] || "";
    next[k] = id;
    set(next);
    pick("");
    announce(players.find((p) => p.id === id)?.name + " in slot " + (k + 1));
  }
  function remove(k: number) {
    const next = slots.slice();
    next[k] = "";
    set(next);
    pick("");
    announce("Slot " + (k + 1) + " cleared");
  }
  const rows = [1, ...shape.split("-").map(Number)].filter(Boolean);
  const total = slots.filter(Boolean).length;
  let i = 0;
  return (
    <section className="tactics">
      <div className="between">
        <h2>
          {size === 5
            ? "Starting five"
            : size === 10
              ? "Starting ten"
              : "Starting XI"}
        </h2>
        <div className="switcher" role="group" aria-label="Lineup format">
          {(["11-a-side", "10-a-side", "Futsal"] as const).map((f) => (
            <button
              key={f}
              aria-pressed={format === f}
              onClick={() => {
                choose(f);
                pick("");
                announce("");
              }}
            >
              {f}
            </button>
          ))}
        </div>
        <select
          aria-label="Formation"
          value={shape}
          onChange={(e) => change(e.target.value)}
        >
          {formations.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <p>
        Drag or select a shirt, then choose a spot to move or swap. Use the name
        below a shirt to change the player. Lineups are temporary.
      </p>
      <Meter
        value={total}
        total={size}
        label={total === size ? "Lineup complete" : "Places filled"}
      />
      <div className="dugout">
        <div
          className={"field " + (size === 5 ? "indoor" : "")}
          aria-label="Tactics board"
          role="group"
        >
          <svg
            viewBox="0 0 400 560"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g fill="none" stroke="currentColor" strokeWidth="1.4">
              <rect x="1" y="1" width="398" height="558" />
              <path d="M1 280H399" />
              <circle cx="200" cy="280" r="51" />
              {[0, 180].map((a) => (
                <g key={a} transform={"rotate(" + a + " 200 280)"}>
                  <path
                    d={
                      size === 5
                        ? "M85 1Q85 90 200 90T315 1"
                        : "M88 1V90H312V1M148 1V33H252V1M165 90Q200 125 235 90"
                    }
                  />
                  <circle cx="200" cy="64" r="2" />
                </g>
              ))}
            </g>
          </svg>
          {rows.map((n, j) => (
            <div className="unit" key={j}>
              {Array.from({ length: n }, () => {
                const k = i++,
                  p = players.find((v) => v.id === slots[k]);
                return (
                  <div
                    className="spot"
                    key={k}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      place(e.dataTransfer.getData("text/plain"), k);
                    }}
                  >
                    <button
                      type="button"
                      aria-label={
                        "Position " + (k + 1) + (p ? ", " + p.name : ", empty")
                      }
                      aria-pressed={!!p && p.id === picked}
                      draggable={!!p}
                      onDragStart={(e) =>
                        p && e.dataTransfer.setData("text/plain", p.id)
                      }
                      onClick={(e) => {
                        if (picked) place(picked, k);
                        else if (p) pick(p.id);
                        else {
                          const select = e.currentTarget
                            .nextElementSibling as HTMLSelectElement;
                          select.focus();
                          select.showPicker?.();
                        }
                      }}
                    >
                      <span className={p ? "jersey" : "vacant"}>
                        {p ? (p.number ?? p.name[0]) : k === 0 ? "GK" : "+"}
                      </span>
                    </button>
                    <select
                      aria-label={"Slot " + (k + 1)}
                      value={p?.id || ""}
                      onChange={(e) =>
                        e.target.value ? place(e.target.value, k) : remove(k)
                      }
                    >
                      <option value="">{p ? "Remove" : "Choose"}</option>
                      {players
                        .filter((v) => !slots.includes(v.id) || v.id === p?.id)
                        .map((v) => (
                          <option value={v.id} key={v.id}>
                            {v.name}
                          </option>
                        ))}
                    </select>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="bench">
          <div className="between">
            <h2>Bench</h2>
            <small>{bench.length} available</small>
          </div>
          <p role="status">
            {picked
              ? players.find((p) => p.id === picked)?.name + " selected"
              : message}
          </p>
          {picked && (
            <button className="textlink" onClick={() => pick("")}>
              Cancel selection
            </button>
          )}
          <div className="reserves">
            {bench.map((p) => (
              <button
                draggable
                key={p.id}
                aria-pressed={picked === p.id}
                onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                onClick={() => pick(picked === p.id ? "" : p.id)}
              >
                <b>{p.number ?? "-"}</b>
                {p.name}
                <small>{p.position}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
export function Analytics({
  data,
  ms,
  open,
}: {
  data: State;
  ms: Match[];
  open: (id: string) => void;
}) {
  type Metric = "goals" | "apps" | "awards";
  const [metric, sort] = useState<Metric>("goals"),
    [a, left] = useState(""),
    [b, right] = useState("");
  const rows = rank(data, ms).sort((x, y) => y[metric] - x[metric]);
  function table(comp: boolean) {
    return (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Player", "Apps", "Goals", "G / app", "MOTM"].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) => (comp ? [a, b].includes(r.id) : r.apps))
              .map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{r.apps}</td>
                  <td>{r.goals}</td>
                  <td>{r.rate}</td>
                  <td>{r.awards}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <>
      <section>
        <div className="between">
          <h2>Leaderboards</h2>
          <select
            value={metric}
            onChange={(e) => sort(e.target.value as Metric)}
          >
            <option value="goals">Golden Boot</option>
            <option value="apps">Most appearances</option>
            <option value="awards">Man of the Match</option>
          </select>
        </div>
        {table(false)}
      </section>
      <section>
        <h2>Compare players</h2>
        <div className="fields">
          {[left, right].map((fn, i) => (
            <select
              key={i}
              aria-label={"Player " + (i + 1)}
              value={i ? b : a}
              onChange={(e) => fn(e.target.value)}
            >
              <option value="">Choose player</option>
              {rows.map((p) => (
                <option key={p.id} disabled={p.id === (i ? a : b)} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ))}
        </div>
        {table(true)}
      </section>
      <History data={data} ms={ms} open={open} />
    </>
  );
}

import { useState, type ReactNode } from "react";
import { Avatar } from "./avatar";
import { Stage } from "./replay/results";
import { resolvePhoto, roster } from "./replay/adapter";
import type { State, Player, rank } from "./data";
import { Star, ChevronRight } from "lucide-react";

export function Squad({
  data,
  ranked,
  history,
  controls,
}: {
  data: State;
  ranked: ReturnType<typeof rank>;
  history: (p: Player) => void;
  controls: (p: Player) => ReactNode;
}) {
  const [query, search] = useState(""),
    [position, filter] = useState("");
  const all = ["pending", "active", "archived"].flatMap((status) =>
    data.players.filter((p) => p.status === status),
  );
  const visible = all.filter(
    (p) =>
      (!position || position === p.position) &&
      [p.name, p.number == null ? "" : "#" + p.number]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const models = roster(data).filter((p) =>
    visible.some((v) => v.status === "active" && v.id === p.id),
  );
  const best = Math.max(0, ...ranked.map((p) => p.goals));
  return (
    <>
      <div className="scout">
        <input
          type="search"
          aria-label="Search squad"
          placeholder="Find a player or shirt number"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter by position"
          value={position}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All positions</option>
          {["GK", "RB", "CB", "LB", "MID", "LW", "RW", "ST"].map((pos) => (
            <option key={pos}>{pos}</option>
          ))}
        </select>
      </div>
      {!!models.length && (
        <Stage
          key={position + ":" + query.trim()}
          players={models}
          title="Team roster"
          resolve={resolvePhoto}
        />
      )}
      {!visible.length && (
        <section>
          {all.length ? "No matching players." : "No squad members yet."}
        </section>
      )}
      <div className="collection">
        {visible.map((p) => {
          const r = ranked.find((v) => v.id === p.id),
            top = p.status === "active" && best > 0 && r?.goals === best;
          return (
            <section key={p.id} className={"passport" + (top ? " golden" : "")}>
              <button
                className="portrait"
                aria-label={p.name}
                disabled={!r}
                onClick={() => history(p)}
              >
                <span className="badge">
                  {p.position}
                  <br />
                  {p.number != null ? "#" + p.number : ""}
                </span>
                <img src="/iba-united.svg" alt="" className="watermark" />
                {p.photo ? (
                  <Avatar player={p} />
                ) : (
                  <span className="jersey" aria-hidden="true">
                    {p.number ?? p.name[0]}
                  </span>
                )}
                <span className="signature">
                  {p.name} {r && <ChevronRight size={18} />}
                </span>
              </button>
              <div className="card-body">
                {top && (
                  <small className="boot">
                    <Star size={13} fill="currentColor" />
                    Top scorer
                  </small>
                )}
                {p.status !== "active" ? (
                  <small>{p.status}</small>
                ) : (
                  <dl>
                    {[
                      ["Apps", r?.apps],
                      ["Goals", r?.goals],
                      ["MOTM", r?.awards],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value ?? 0}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {p.foot && (
                  <p>{p.foot === "Both" ? "Both feet" : p.foot + " foot"}</p>
                )}
                {controls(p)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

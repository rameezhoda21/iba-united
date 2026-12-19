import { useState } from "react";
import { State, Player, Season, Cup, Match, Practice, today } from "./data";
import { Button } from "../components/ui/button";
import { db } from "./cloud";
const positions = ["GK", "RB", "CB", "LB", "MID", "RW", "LW", "ST"];
export type Item = Player | Season | Cup | Match | Practice;
import {
  decodeFormation,
  encodeFormation,
  shapes,
  isIbaGround,
} from "./formats";
import type { MatchFormat } from "./replay/model";
export function Editor({
  data,
  defaultFormat = "11-a-side",
  kind,
  item,
  season,
  cup,
  save,
  busy,
}: {
  data: State;
  kind: string;
  defaultFormat?: MatchFormat;
  item?: Item;
  season: string;
  cup: string;
  save: (path: string, body: unknown) => void;
  busy: boolean;
}) {
  const old = (item as Partial<Player & Season & Cup & Match & Practice>) || {};
  const [sid, setSid] = useState(
    old.season || season || data.seasons?.find((s) => !s.archived)?.id || "",
  );
  const [tid, setTid] = useState(old.id ? old.tournament || "" : cup);
  const initial = decodeFormation(old.formation || "");
  const [manualFormat, setFormat] = useState<MatchFormat>(
    old.id ? initial.format : defaultFormat,
  );
  const [venue, setVenue] = useState(old.venue || "");
  const automatic = isIbaGround(venue);
  const format = automatic ? "10-a-side" : manualFormat;
  const [formations, setFormations] = useState<
    Partial<Record<MatchFormat, string>>
  >({ [initial.format]: initial.shape });
  const shape = formations[format] || "";
  const [status, setStatus] = useState(old.walkover ? "Walkover" : kind);
  const done = status === "Result";
  const walkover = status === "Walkover";
  const [goals, setGoals] = useState<Record<string, number>>(
    Object.fromEntries(
      kind == "Training"
        ? data.attendance
            .filter((a) => a.session === old.id)
            .map((a) => [a.player, 0])
        : data.appearances
            ?.filter((a) => a.match === old.id)
            .map((a) => [a.player, a.goals]) || [],
    ),
  );
  const [shootout, toggleShootout] = useState(old.pens_for != null);
  const [home, setHome] = useState(String(old.scored ?? ""));
  const [away, setAway] = useState(String(old.conceded ?? ""));
  const tied = home !== "" && away !== "" && Number(home) === Number(away);
  const [star, setStar] = useState(old.motm || "");
  const [uploading, uploadingNow] = useState(false);
  const [uploadError, reportUpload] = useState("");
  const [photo, setPhoto] = useState(old.photo || "");
  function field(
    label: string,
    key: keyof typeof old,
    type = "text",
    required = true,
    options?: string[],
  ) {
    const v = old[key] ?? (type == "date" ? today() : "");
    return (
      <label>
        {label}
        {options ? (
          <select name={key} defaultValue={String(v)} required={required}>
            {options.map((o) => (
              <option key={o} value={o}>
                {o || "Unspecified"}
              </option>
            ))}
          </select>
        ) : (
          <input
            name={key}
            type={type}
            min={type == "number" ? (key == "place" ? 1 : 0) : undefined}
            max={key == "number" ? 99 : undefined}
            required={required}
            defaultValue={String(v)}
          />
        )}
      </label>
    );
  }
  const people = data.players?.filter(
    (p) =>
      p.status == "active" ||
      data.appearances.some((a) => a.match === old.id && a.player === p.id) ||
      data.attendance.some((a) => a.session === old.id && a.player === p.id),
  );
  const match = ["Result", "Fixture", "Walkover"].includes(kind);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const obj: Record<string, unknown> = Object.fromEntries(
          new FormData(e.currentTarget),
        );
        for (const k of [
          "number",
          "place",
          "scored",
          "conceded",
          "pens_for",
          "pens_against",
        ])
          if (k in obj) obj[k] = obj[k] === "" ? null : Number(obj[k]);
        if (old.id) obj.id = old.id;
        if (kind == "Season") obj.archived = !!obj.archived;
        if (match) {
          if (obj.pens_for != null && obj.pens_for === obj.pens_against) {
            const input = e.currentTarget.elements.namedItem(
              "pens_against",
            ) as HTMLInputElement;
            input.setCustomValidity("The shootout must have a winner.");
            input.reportValidity();
            input.setCustomValidity("");
            return;
          }
          obj.venue = automatic ? "IBA Ground" : venue.trim();
          obj.walkover = walkover;
          obj.tournament = tid || null;
          obj.formation = encodeFormation(format, shape);
          if (done) Object.assign(obj, { goals, motm: star });
        }
        if (kind == "Training") obj.present = Object.keys(goals);
        save(
          match
            ? "matches"
            : kind == "Profile"
              ? "register"
              : kind.toLowerCase() + (kind == "Training" ? "" : "s"),
          obj,
        );
      }}
    >
      <div className="fields">
        {["Player", "Profile"].includes(kind) && (
          <>
            {field("Full name", "name")}
            {field("Jersey number", "number", "number", false)}
            <label>
              Position
              <select
                name="position"
                required
                defaultValue={
                  old.position && positions.includes(old.position)
                    ? old.position
                    : ""
                }
              >
                <option value="" disabled>
                  {old.position && !positions.includes(old.position)
                    ? `Choose position (previously ${old.position})`
                    : "Choose position"}
                </option>
                {positions.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </label>
            {field("Preferred foot", "foot", "text", true, [
              "Right",
              "Left",
              "Both",
            ])}
            {db ? (
              <>
                <input type="hidden" name="photo" value={photo} />
                <label>
                  Player photo (JPEG, PNG or WebP, up to 3 MB)
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!db || !file) return;
                      reportUpload("");
                      uploadingNow(true);
                      try {
                        if (
                          file.size > 3145728 ||
                          !["image/png", "image/jpeg", "image/webp"].includes(
                            file.type,
                          )
                        )
                          throw Error("Choose a JPEG, PNG or WebP up to 3 MB.");
                        const user = (await db.auth.getSession()).data.session
                          ?.user;
                        if (!user) throw Error("Sign in again.");
                        const path = user.id + "/" + crypto.randomUUID();
                        const { error } = await db.storage
                          .from("player-photos")
                          .upload(path, file, { contentType: file.type });
                        if (error) throw error;
                        setPhoto("storage:" + path);
                      } catch (e) {
                        reportUpload((e as Error).message);
                      } finally {
                        uploadingNow(false);
                      }
                    }}
                  />
                </label>
                {photo && (
                  <button type="button" onClick={() => setPhoto("")}>
                    Remove photo
                  </button>
                )}
                {uploadError && <p role="alert">{uploadError}</p>}
              </>
            ) : (
              field("Photo URL (HTTPS)", "photo", "url", false)
            )}
          </>
        )}
        {kind == "Season" && (
          <>
            {field("Season name", "name")}
            {old.id && (
              <label>
                <input
                  type="checkbox"
                  name="archived"
                  defaultChecked={old.archived}
                />{" "}
                Archived
              </label>
            )}
          </>
        )}
        {(match || kind == "Tournament" || kind == "Training") && (
          <label>
            Season
            <select
              required
              name="season"
              value={sid}
              onChange={(e) => {
                setSid(e.target.value);
                setTid("");
              }}
            >
              {!sid && <option value="">Create a season first</option>}
              {data.seasons
                .filter((s) => !s.archived || old.season == s.id || sid == s.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {kind == "Tournament" && (
          <>
            {field("Tournament name", "name")}
            {field("Start date", "start", "date")}
            {field("End date", "end", "date")}
            {field("Location", "location")}
            {field("Format", "format")}
            {field("Finishing position", "place", "number", false)}
          </>
        )}
        {match && (
          <>
            <label>
              Competition
              <select value={tid} onChange={(e) => setTid(e.target.value)}>
                <option value="">Friendly</option>
                {data.tournaments
                  .filter((t) => t.season === sid)
                  .map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </label>
            {field("Opponent", "opponent")}
            {tid && field("Stage", "stage", "text", false)}
            <label>
              Venue
              <input
                name="venue"
                list="match-venues"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                required={!walkover}
              />
            </label>
            <datalist id="match-venues">
              <option value="IBA Ground" />
            </datalist>
            <label>
              Match format
              <select
                value={format}
                disabled={automatic}
                onChange={(e) => {
                  setFormat(e.target.value as MatchFormat);
                }}
              >
                <option>11-a-side</option>
                <option>10-a-side</option>
                <option>Futsal</option>
              </select>
              {automatic && (
                <small role="status">10-a-side at IBA Ground</small>
              )}
            </label>
            <label>
              Formation
              <select
                value={shape}
                onChange={(e) =>
                  setFormations({ ...formations, [format]: e.target.value })
                }
              >
                <option value="">Unspecified</option>
                {shape && !shapes[format].includes(shape) && (
                  <option>{shape}</option>
                )}
                {shapes[format].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {(match || kind == "Training") && (
          <>
            {field("Date", "date", "date")}
            {kind === "Training" && field("Venue", "venue")}
          </>
        )}
        {match && old.scored == null && (
          <label>
            Match status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="Fixture">Scheduled</option>
              <option value="Result">Record result</option>
              <option value="Walkover">Walkover</option>
            </select>
            {walkover && (
              <small>
                Counts as an IBA UNITED win. No goals, clean sheet or player
                appearances.
              </small>
            )}
          </label>
        )}
        {done && (
          <>
            <label>
              Goals scored
              <input
                type="number"
                required
                min={0}
                name="scored"
                value={home}
                onChange={(e) => setHome(e.target.value)}
              />
            </label>
            <label>
              Goals conceded
              <input
                type="number"
                required
                min={0}
                name="conceded"
                value={away}
                onChange={(e) => setAway(e.target.value)}
              />
            </label>
            {tid && (
              <fieldset className="pens-box">
                <label>
                  <input
                    type="checkbox"
                    disabled={!tied}
                    checked={tied && shootout}
                    onChange={(e) => toggleShootout(e.target.checked)}
                  />
                  Knockout match decided on penalties
                </label>
                {!tied ? (
                  <p>
                    Enter a level score after normal or extra time to enable
                    penalties.
                  </p>
                ) : (
                  shootout && (
                    <>
                      <div className="fields">
                        {field("IBA UNITED penalties", "pens_for", "number")}
                        {field("Opponent penalties", "pens_against", "number")}
                      </div>
                      <p>
                        Enter successful kicks only. Leave shootout goals out of
                        player totals.
                      </p>
                    </>
                  )
                )}
              </fieldset>
            )}
          </>
        )}
      </div>
      {(done || kind == "Training") && (
        <>
          <h3>{done ? "Participants & goals" : "Present at training"}</h3>
          {!people.length && <p>Add players to your squad first.</p>}
          {people.map((p) => (
            <div className="row" key={p.id}>
              <label>
                <input
                  type="checkbox"
                  checked={p.id in goals}
                  onChange={() => {
                    const g = { ...goals };
                    if (p.id in g) {
                      delete g[p.id];
                      if (star == p.id) setStar("");
                    } else g[p.id] = 0;
                    setGoals(g);
                  }}
                />{" "}
                {p.name} · {p.position}
              </label>
              {done && p.id in goals && (
                <input
                  className="small"
                  type="number"
                  min="0"
                  aria-label={p.name + " goals"}
                  required
                  value={goals[p.id] ?? ""}
                  onChange={(e) =>
                    setGoals({ ...goals, [p.id]: e.target.valueAsNumber })
                  }
                />
              )}
            </div>
          ))}
          {done && (
            <label>
              Man of the Match
              <select
                required
                value={star}
                onChange={(e) => setStar(e.target.value)}
              >
                <option value="">Select participant</option>
                {people
                  .filter((p) => p.id in goals)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </>
      )}
      <Button disabled={busy || uploading || !!uploadError}>
        {kind == "Profile"
          ? "Request approval"
          : "Save " + status.toLowerCase()}
      </Button>
    </form>
  );
}

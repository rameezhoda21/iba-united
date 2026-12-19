import { matchScore } from "./data";
import {
  day,
  hasResult,
  rank,
  result,
  stats,
  today,
  type Cup,
  type State,
} from "./data";
import { ChevronRight, Trophy } from "lucide-react";

export function Journey({
  data,
  tournament,
  open,
}: {
  data: State;
  tournament: Cup;
  open: (id: string) => void;
}) {
  const games = data.matches
    .filter((m) => m.tournament === tournament.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const record = stats(games);
  const players = rank(data, games);
  const goals = Math.max(0, ...players.map((p) => p.goals));
  if (!games.length) return <p>No matches added yet.</p>;
  return (
    <details className="journey" open>
      <summary>
        <span>Tournament journey</span>
        <span>
          {record.w}W &middot; {record.d}D &middot; {record.l}L
        </span>
      </summary>
      <ol>
        {games.map((m) => (
          <li key={m.id}>
            <button onClick={() => open(m.id)}>
              <span className="waypoint">
                {hasResult(m) ? (
                  <b className={result(m)}>{result(m)}</b>
                ) : (
                  <span aria-label="Scheduled" />
                )}
              </span>
              <span>
                <small>
                  {m.stage || "Match"} &middot; {day(m.date)}
                </small>
                <span className="opponent">{m.opponent}</span>
              </span>
              <span className="decision">
                {m.walkover
                  ? "Walkover win"
                  : m.scored === null
                    ? m.date < today()
                      ? "Result due"
                      : "Scheduled"
                    : matchScore(m)}
              </span>
              <ChevronRight size={16} />
            </button>
          </li>
        ))}
      </ol>
      <footer>
        {tournament.place && (
          <span>
            <Trophy size={16} />
            {tournament.place === 1
              ? "Champions"
              : "Finished #" + tournament.place}
          </span>
        )}
        {goals > 0 && (
          <span>
            Top scorer
            {players.filter((p) => p.goals === goals).length > 1
              ? "s"
              : ""}{" "}
            &middot;{" "}
            {players
              .filter((p) => p.goals === goals)
              .map((p) => p.name)
              .join(", ")}{" "}
            ({goals})
          </span>
        )}
        <span>
          {record.gf} scored &middot; {record.ga} conceded
        </span>
      </footer>
    </details>
  );
}

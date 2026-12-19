import { test, expect } from "@playwright/test";
import { type Match, stats, result } from "../app/data";
test("an awarded win counts once without a score or clean sheet", () => {
  const fixture: Match = {
    id: "1",
    season: "s",
    date: "2026-12-17",
    venue: "",
    opponent: "Visitors",
    tournament: null,
    scored: null,
    conceded: null,
    motm: null,
    formation: "",
    stage: "",
  };
  const win = { ...fixture, id: "2", walkover: true };
  expect(result(win)).toBe("W");
  expect(stats([win, fixture])).toEqual({
    n: 1,
    w: 1,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    cs: 0,
    pct: "100%",
  });
  expect(
    stats([
      win,
      fixture,
      { ...fixture, id: "3", scored: 0, conceded: 0 },
      { ...fixture, id: "4", scored: 1, conceded: 2 },
    ]),
  ).toEqual({
    n: 3,
    w: 1,
    d: 1,
    l: 1,
    gf: 1,
    ga: 2,
    gd: -1,
    cs: 1,
    pct: "33%",
  });
});

test("shootouts decide results but do not add goals", () => {
  const match: Match = {
    id: "ko",
    season: "s",
    tournament: "cup",
    date: "2026-12-19",
    venue: "Home",
    opponent: "City",
    formation: "",
    stage: "Final",
    scored: 1,
    conceded: 1,
    pens_for: 4,
    pens_against: 3,
    motm: "a",
  };
  expect(result(match)).toBe("W");
  const loss = { ...match, scored: 0, conceded: 0, pens_for: 0 };
  expect(result(loss)).toBe("L");
  expect(stats([match, loss])).toEqual({
    n: 2,
    w: 1,
    d: 0,
    l: 1,
    gf: 1,
    ga: 1,
    gd: 0,
    cs: 1,
    pct: "50%",
  });
});

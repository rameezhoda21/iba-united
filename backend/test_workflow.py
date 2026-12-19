import os, tempfile
from pathlib import Path
from secrets import token_hex

folder = tempfile.TemporaryDirectory()
os.environ.update(
    LOCAL_AUTH="1",
    DATABASE_URL="sqlite:///" + str(Path(folder.name) / "test.db"),
    LOCAL_PASSWORD=token_hex(),
)
from fastapi.testclient import TestClient
from .main import app, engine
import atexit

atexit.register(engine.dispose)


def client(captain=False):
    c = TestClient(app)
    r = c.post(
        "/login",
        json=dict(
            email="captain@local.test" if captain else token_hex() + "@test.local",
            password=os.environ["LOCAL_PASSWORD"] if captain else token_hex(),
            signup=not captain,
        ),
    )
    c.headers["Authorization"] = "Bearer " + r.json()["token"]
    return c


profile = dict(name="Test Player", position="MID", foot="Left")


def test_permissions():
    assert TestClient(app).get("/state").status_code in (401, 403)
    c = client()
    for route in [
        "players",
        "seasons",
        "matches",
        "training",
        "tournaments",
        "players/x/active",
    ]:
        assert c.post("/" + route, json={}).status_code == 403
    assert c.post("/register", json=profile | dict(id="fake")).status_code == 403


def test_season():
    a = client(True)
    p = client()

    def add(path, **data):
        r = a.post("/" + path, json=data)
        assert r.status_code == 200, r.text
        return r.json()

    def state():
        return p.get("/state").json()

    key = p.post("/register", json=profile).json()
    assert "players" not in state()
    visitor = TestClient(app)
    assert visitor.get("/public/state").json()["players"] == []
    assert visitor.post("/matches", json={}).status_code in (401,403)
    add(f"players/{key}/active")
    other = add("players", **profile)
    s = add("seasons", name="Test season")
    date = "2025-01-01"
    t = add(
        "tournaments",
        name="Cup",
        season=s,
        start=date,
        end=date,
        location="Campus",
        format="League",
    )
    m = dict(season=s, date=date, opponent="Away", tournament=t, venue="Home")
    knockout = add("tournaments", name="Finals", season=s, start=date, end=date,
                   location="Campus", format="Knockout")
    final = m | dict(tournament=knockout, stage="Final", scored=1, conceded=1,
                     motm=key, goals={key: 1}, pens_for=4, pens_against=3)
    for changes in [dict(tournament=None), dict(pens_for=None), dict(pens_against=4),
                    dict(pens_for=-1), dict(conceded=0), dict(walkover=True),
                    dict(scored=None, conceded=None, motm=None, goals={})]:
        assert a.post("/matches", json=final | changes).status_code == 422
    discard = add("matches", **m)
    add("availability", match=discard, player=key, available=True)
    remove = f"/matches/{discard}/remove"
    assert p.post(remove).status_code == 403
    assert a.post(remove).status_code == 200
    assert all(x["id"] != discard for x in state()["matches"])
    assert all(x["match"] != discard for x in state()["availability"])
    assert a.post(remove).status_code == 404
    id = add("matches", **m)
    add_reply = dict(match=id, available=True)
    assert (
        p.post("/availability", json=add_reply | dict(player=other)).status_code == 403
    )
    assert p.post("/availability", json=add_reply | dict(player=key)).status_code == 200
    add("matches", **m, id=id, walkover=True)
    assert a.post(f"/matches/{id}/remove").status_code == 409
    assert next(x for x in state()["matches"] if x["id"] == id)["walkover"]
    assert p.post("/availability", json=add_reply | dict(player=key)).status_code == 422
    for extra in [dict(scored=0, conceded=0, motm=key, goals={key: 0}), dict(goals={key: 0}), dict(motm=key)]:
        assert a.post("/matches", json=m | dict(id=id, walkover=True) | extra).status_code == 422
    add("matches", **m, id=id, walkover=False)
    m.update(id=id, scored=2, conceded=0, motm=other, goals={key: 2})
    assert a.post("/matches", json=m).status_code == 422
    m.update(motm=key)
    add("matches", **m)
    assert p.post("/matches", json=m).status_code == 403
    assert a.post("/matches", json=m | dict(scored=3)).status_code == 422
    assert a.post(f"/matches/{id}/remove").status_code == 409
    assert state()["appearances"][0]["goals"] == 2
    add("matches", **(m | dict(scored=1, goals={key: 0, other: 1}, motm=other)))
    final_id = add("matches", **final)
    def saved():
        return next(x for x in state()["matches"] if x["id"] == final_id)
    assert saved()["pens_for"] == 4 and saved()["scored"] == 1
    add("matches", **(final | dict(id=final_id, pens_for=0)))
    assert saved()["pens_for"] == 0
    add("matches", **(final | dict(id=final_id, pens_for=None, pens_against=None)))
    assert saved()["pens_against"] is None
    add(f"players/{other}/archived")
    assert sum(x["goals"] for x in state()["appearances"]) == 2
    assert next(x for x in state()["matches"] if x["id"] == id)["motm"] == other
    add("training", season=s, date=date, venue="Pitch", present=[key])
    assert state()["attendance"][0]["player"] == key
    public = visitor.get("/public/state").json()
    assert public["user"]["role"] == "guest"
    assert len(public["matches"]) == 2 and public["appearances"]
    assert all(not public[k] for k in ("training", "attendance", "availability"))
    assert all(set(row) == {"id","name","position","number","status"} for row in public["players"])


def test_position_choices():
    from .main import Player
    from pydantic import ValidationError
    import pytest

    for code in ("GK", "RB", "CB", "LB", "MID", "RW", "LW", "ST"):
        assert Player(**(profile | {"position": code})).position == code
    for code in ("DEF", "FWD", ""):
        with pytest.raises(ValidationError):
            Player(**(profile | {"position": code}))

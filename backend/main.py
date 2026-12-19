from datetime import date as Day
from typing import Literal
from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field, ConfigDict
from .db import (
    engine,
    players,
    seasons,
    tournaments,
    matches,
    appearances,
    training,
    attendance,
    availability,
)
from .auth import router, require, identity, admin, uid

app = FastAPI(title="IBA UNITED")
app.include_router(router)


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return JSONResponse({"detail": "Duplicate account or invalid reference"}, 409)


class Record(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, str_max_length=300)
    id: str | None = None


class Named(Record):
    name: str = Field(min_length=1, max_length=80)


class Player(Named):
    number: int | None = Field(None, ge=0, le=99)
    position: Literal["GK", "RB", "CB", "LB", "MID", "RW", "LW", "ST"]
    foot: Literal["Left", "Right", "Both"]
    photo: str = Field(
        "",
        pattern=r"^(https://\S+|storage:[a-f0-9-]{36}/[a-f0-9-]{36})?$",
        max_length=2048,
    )


class Season(Named):
    archived: bool = False


class Tournament(Named):
    season: str
    start: Day
    end: Day
    location: str
    format: str
    place: int | None = Field(None, ge=1)


class Session(Record):
    date: Day
    venue: str
    season: str


class Practice(Session):
    present: set[str]


class Match(Session):
    walkover: bool = False
    tournament: str | None = None
    opponent: str = Field(min_length=1)
    formation: str = ""
    stage: str = ""
    scored: int | None = Field(None, ge=0)
    pens_for: int | None = Field(None, ge=0, strict=True)
    pens_against: int | None = Field(None, ge=0, strict=True)
    conceded: int | None = Field(None, ge=0)
    motm: str | None = None
    goals: dict[str, int] = {}


class Reply(BaseModel):
    match: str
    player: str
    available: bool


def find(c, t, id):
    row = c.execute(select(t).where(t.c.id == id).with_for_update()).first()
    require(row is not None, "Record not found", 404)
    return row


def save(c, t, item, **extra):
    values = item.model_dump(exclude={"id", "goals", "present"}) | extra
    if item.id:
        find(c, t, item.id)
        c.execute(t.update().where(t.c.id == item.id).values(**values))
        return item.id
    key = uid()
    c.execute(t.insert().values(id=key, **values))
    return key


@app.get("/public/state")
def public_state():
    """Separate allowlist so new private fields never become public by default."""
    result = dict(
        user=dict(role="guest", status="active", player=None),
        training=[], attendance=[], availability=[],
    )
    columns = {
        players: "id name number position status",
        seasons: "id name archived",
        tournaments: "id name season start end location format place",
        matches: "id season tournament date opponent venue stage formation scored conceded pens_for pens_against walkover motm",
        appearances: "match player goals",
    }
    with engine.begin() as c:
        for table, names in columns.items():
            query = select(*(table.c[name] for name in names.split()))
            if table is players:
                query = query.where(players.c.status.in_(["active", "archived"]))
            result[table.name] = [dict(row) for row in c.execute(query).mappings()]
    return result


@app.get("/state")
def state(user=Depends(identity)):
    result = dict(user=user)
    if user["status"] != "active":
        return result
    with engine.begin() as c:
        for table in [
            players,
            seasons,
            tournaments,
            matches,
            appearances,
            training,
            attendance,
            availability,
        ]:
            query = select(table)
            if table is players and user["role"] != "captain":
                query = query.where(players.c.status != "pending")
            result[table.name] = [
                {k: v for k, v in r.items() if k != "account"}
                for r in c.execute(query).mappings()
            ]
    return result


@app.post("/register")
def register(item: Player, user=Depends(identity)):
    if item.photo.startswith("storage:"):
        require(
            item.photo.startswith("storage:" + user["account"] + "/"),
            "Invalid photo owner",
        )
    require(user["status"] == "new" and item.id is None, "Already registered", 403)
    with engine.begin() as c:
        return save(c, players, item, status="pending", account=user["account"])


@app.post("/players")
def player(item: Player, user=Depends(admin)):
    with engine.begin() as c:
        return save(c, players, item, **({} if item.id else {"status": "active"}))


@app.post("/players/{id}/{status}")
def approve(id: str, status: Literal["active", "archived"], user=Depends(admin)):
    with engine.begin() as c:
        find(c, players, id)
        c.execute(players.update().where(players.c.id == id).values(status=status))


@app.post("/seasons")
def season(item: Season, user=Depends(admin)):
    with engine.begin() as c:
        return save(c, seasons, item)


@app.post("/tournaments")
def tournament(item: Tournament, user=Depends(admin)):
    require(item.end >= item.start, "Check tournament dates")
    with engine.begin() as c:
        find(c, seasons, item.season)
        if item.id:
            require(
                find(c, tournaments, item.id).season == item.season,
                "Cannot move a tournament",
            )
        return save(c, tournaments, item)


def eligible(c, ids, previous):
    for key in sorted(ids):
        require(
            find(c, players, key).status == "active" or key in previous,
            "Select active players",
        )


@app.post("/matches")
def match(item: Match, user=Depends(admin)):
    complete = item.scored is not None
    require(complete == (item.conceded is not None), "Enter both scores")
    require(not (item.walkover and complete), "Walkovers cannot have scores")
    if item.pens_for is not None or item.pens_against is not None:
        require(item.tournament and complete and item.scored == item.conceded,
                "Shootouts require a tied tournament result")
        require(item.pens_for is not None and item.pens_against is not None,
                "Enter both shootout scores")
        require(item.pens_for != item.pens_against, "The shootout needs a winner")
    if complete:
        require(item.motm in item.goals, "Choose a participating MOTM")
        require(
            all(g >= 0 for g in item.goals.values())
            and sum(item.goals.values()) == item.scored,
            "Player goals must equal the team score",
        )
    else:
        require(not item.goals and item.motm is None, "Fixtures cannot have results")
    with engine.begin() as c:
        find(c, seasons, item.season)
        if item.tournament:
            require(
                find(c, tournaments, item.tournament).season == item.season,
                "Wrong season",
            )
        if item.id:
            old = find(c, matches, item.id)
            require(complete or old.scored is None, "Cannot erase a result")
        key = save(c, matches, item)
        clause = appearances.c.match == key
        eligible(
            c, item.goals, set(c.scalars(select(appearances.c.player).where(clause)))
        )
        c.execute(appearances.delete().where(clause))
        for player, goals in item.goals.items():
            c.execute(
                appearances.insert().values(match=key, player=player, goals=goals)
            )
        return key


@app.post("/matches/{id}/remove")
def remove_fixture(id: str, user=Depends(admin)):
    with engine.begin() as c:
        fixture = find(c, matches, id)
        require(
            fixture.scored is None and not fixture.walkover,
            "Only unplayed fixtures without a result can be removed",
            409,
        )
        c.execute(availability.delete().where(availability.c.match == id))
        c.execute(matches.delete().where(matches.c.id == id))
    return id


@app.post("/training")
def practice(item: Practice, user=Depends(admin)):
    with engine.begin() as c:
        key = save(c, training, item)
        clause = attendance.c.session == key
        eligible(
            c, item.present, set(c.scalars(select(attendance.c.player).where(clause)))
        )
        c.execute(attendance.delete().where(clause))
        for player in item.present:
            c.execute(attendance.insert().values(session=key, player=player))
        return key


@app.post("/availability")
def reply(item: Reply, user=Depends(identity)):
    require(
        user["status"] == "active"
        and (user["role"] == "captain" or user["player"] == item.player),
        "Access denied",
        403,
    )
    with engine.begin() as c:
        fixture = find(c, matches, item.match)
        require(fixture.scored is None and not fixture.walkover, "Availability is closed")
        eligible(c, [item.player], [])
        c.execute(
            availability.delete().where(
                availability.c.match == item.match, availability.c.player == item.player
            )
        )
        c.execute(availability.insert().values(**item.model_dump()))

import os
from sqlalchemy import (
    create_engine,
    MetaData,
    Table,
    Column as C,
    String,
    Integer,
    Boolean,
    ForeignKey,
    Date,
    CheckConstraint,
    event,
    UniqueConstraint,
)

url = os.environ["DATABASE_URL"]
local = os.getenv("LOCAL_AUTH") == "1"
if local and not url.startswith("sqlite:"):
    raise RuntimeError("Local authentication requires SQLite")
if url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+psycopg://", 1)
engine = create_engine(url, pool_pre_ping=True)
meta = MetaData()


def key():
    return C("id", String, primary_key=True)


def name():
    return C("name", String, nullable=False)


def ref(field, table, optional=False):
    return C(field, String, ForeignKey(table + ".id"), nullable=optional)


players = Table(
    "players",
    meta,
    key(),
    name(),
    C("account", String, unique=True),
    C("status", String, nullable=False),
    C("number", Integer),
    C("position", String),
    C("foot", String),
    C("photo", String),
)
seasons = Table("seasons", meta, key(), name(), C("archived", Boolean, nullable=False))
tournaments = Table(
    "tournaments",
    meta,
    key(),
    name(),
    ref("season", "seasons"),
    C("start", Date),
    C("end", Date),
    C("location", String),
    C("format", String),
    C("place", Integer),
    UniqueConstraint("id", "season"),
)
matches = Table(
    "matches",
    meta,
    key(),
    ref("season", "seasons"),
    ref("tournament", "tournaments", True),
    C("date", Date, nullable=False),
    C("opponent", String),
    C("venue", String),
    C("stage", String),
    C("formation", String),
    C("scored", Integer),
    C("pens_for", Integer),
    C("pens_against", Integer),
    CheckConstraint("""(pens_for IS NULL AND pens_against IS NULL) OR
    (pens_for IS NOT NULL AND pens_against IS NOT NULL AND
     pens_for >= 0 AND pens_against >= 0 AND pens_for <> pens_against AND
     tournament IS NOT NULL AND NOT walkover AND scored IS NOT NULL AND conceded IS NOT NULL AND scored = conceded)""", name="valid_shootout"),
    C("walkover", Boolean, nullable=False, server_default="0"),
    CheckConstraint("not walkover or (scored is null and conceded is null and motm is null)"),
    C("conceded", Integer),
    ref("motm", "players", True),
    CheckConstraint(
        "(scored is null and conceded is null and motm is null) or (scored is not null and conceded is not null and scored>=0 and conceded>=0 and motm is not null)"
    ),
)


def link(table):
    return C(table[:-1], String, ForeignKey(table + ".id"), primary_key=True)


appearances = Table(
    "appearances",
    meta,
    C("match", String, ForeignKey("matches.id"), primary_key=True),
    link("players"),
    C("goals", Integer, nullable=False),
    CheckConstraint("goals>=0"),
)
availability = Table(
    "availability",
    meta,
    C("match", String, ForeignKey("matches.id"), primary_key=True),
    link("players"),
    C("available", Boolean, nullable=False),
)
training = Table(
    "training",
    meta,
    key(),
    ref("season", "seasons"),
    C("date", Date),
    C("venue", String),
)
attendance = Table(
    "attendance",
    meta,
    C("session", String, ForeignKey("training.id"), primary_key=True),
    link("players"),
)
if local:
    accounts = Table(
        "accounts", meta, key(), C("email", String, unique=True), C("password", String)
    )
    sessions = Table(
        "sessions", meta, key(), ref("account", "accounts"), C("expires", Integer)
    )

    @event.listens_for(engine, "connect")
    def foreign_keys(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")

    meta.create_all(engine)
    with engine.begin() as conn:
        if "walkover" not in {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(matches)")}:
            conn.exec_driver_sql("ALTER TABLE matches ADD COLUMN walkover BOOLEAN NOT NULL DEFAULT FALSE CHECK (NOT walkover OR (scored IS NULL AND conceded IS NULL AND motm IS NULL))")

        if "pens_for" not in {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(matches)")}:
            conn.exec_driver_sql("ALTER TABLE matches ADD COLUMN pens_for INTEGER")
            conn.exec_driver_sql("""ALTER TABLE matches ADD COLUMN pens_against INTEGER CHECK ((pens_for IS NULL AND pens_against IS NULL) OR
    (pens_for IS NOT NULL AND pens_against IS NOT NULL AND
     pens_for >= 0 AND pens_against >= 0 AND pens_for <> pens_against AND
     tournament IS NOT NULL AND NOT walkover AND scored IS NOT NULL AND conceded IS NOT NULL AND scored = conceded))""")

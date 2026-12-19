"""Launch FastAPI against IBA UNITED's hosted project. Never log secrets."""

from pathlib import Path
import os
from uuid import UUID
from sqlalchemy.engine import URL
import uvicorn


def configure():
    values = {}
    for line in (
        Path(__file__)
        .resolve().parents[1].joinpath("api", ".env.cloud")
        .read_text(encoding="utf-8-sig")
        .splitlines()
    ):
        if line.strip() and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            values[key.strip()] = value
    if not values.get("SUPABASE_DB_PASSWORD"):
        raise SystemExit("Fill SUPABASE_DB_PASSWORD in api/.env.cloud")
    try:
        captain = str(UUID(values.get("CAPTAIN_ID", "").strip()))
    except ValueError:
        raise SystemExit(
            "Set CAPTAIN_ID to the captain's Supabase Auth user UUID in api/.env.cloud"
        )
    url = URL.create(
        "postgresql+psycopg",
        username="postgres.avsuqfbaeedjfqtdvifz",
        password=values["SUPABASE_DB_PASSWORD"],
        host="aws-0-eu-west-1.pooler.supabase.com",
        port=5432,
        database="postgres",
        query={"sslmode": "require", "connect_timeout": "10"},
    )
    os.environ.update(
        LOCAL_AUTH="0",
        DATABASE_URL=url.render_as_string(hide_password=False),
        SUPABASE_URL=values["SUPABASE_URL"],
        SUPABASE_KEY=values["SUPABASE_KEY"],
        CAPTAIN_ID=captain,
    )


if __name__ == "__main__":
    configure()
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8011)

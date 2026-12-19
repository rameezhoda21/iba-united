"""Interactive Windows setup. Credentials stay on this computer."""

from getpass import getpass
from pathlib import Path
import os
import tempfile
import psycopg

REF = "avsuqfbaeedjfqtdvifz"
KEY = "sb_publishable_kXwrrbxn_aq6l9Z3GWqkhg_3Q4hl2SC"


def lookup(email, password):
    with psycopg.connect(
        host="aws-0-eu-west-1.pooler.supabase.com",
        port=5432,
        dbname="postgres",
        user="postgres." + REF,
        password=password,
        sslmode="require",
        connect_timeout=12,
    ) as conn:
        conn.execute("set transaction read only")
        row = conn.execute(
            "select id, email_confirmed_at from auth.users "
            "where lower(email)=lower(%s) and deleted_at is null",
            (email,),
        ).fetchone()
        if not row or not row[1]:
            raise SystemExit(
                "Create and confirm this email under Supabase Authentication > Users first."
            )
        conn.execute("select id from public.seasons limit 1")
        return str(row[0])


def main():
    print("IBA UNITED season tracker")
    print(
        "Use the email you personally control and confirmed under Authentication > Users."
    )
    email = input("Captain email: ").strip()
    if "@" not in email:
        raise SystemExit("Enter an email address.")
    password = getpass(
        "Supabase project database password (hidden, not the captain login): "
    )
    if not password:
        raise SystemExit("A database password is required.")
    try:
        captain = lookup(email, password)
    except psycopg.Error:
        raise SystemExit(
            "Cannot verify the database connection. Check the project password, pooler and network. Nothing saved."
        )
    print("Verified account:", email)
    if (
        input(
            "Make this account captain and save settings in api/.env.cloud? [y/N] "
        ).lower()
        != "y"
    ):
        return
    path = Path(__file__).resolve().parents[1].joinpath("api", ".env.cloud")
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=path.parent, prefix=".env.", delete=False
    ) as f:
        f.write(
            f"SUPABASE_URL=https://{REF}.supabase.co\nSUPABASE_KEY={KEY}\n"
            f"SUPABASE_DB_PASSWORD={password}\nCAPTAIN_ID={captain}\n"
        )
    os.replace(f.name, path)
    print(
        "Settings saved. Run .\\start-cloud.cmd and npm.cmd run dev:cloud in separate terminals."
    )


if __name__ == "__main__":
    main()

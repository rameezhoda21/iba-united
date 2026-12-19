import os, time, secrets, hashlib
import httpx
from fastapi import Depends, HTTPException, APIRouter
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from uuid import uuid4
from . import db

router = APIRouter()


def uid():
    return str(uuid4())


def require(condition, message="Invalid request", status=422):
    if not condition:
        raise HTTPException(status, message)


def password(value, salt):
    return hashlib.pbkdf2_hmac("sha256", value.encode(), salt.encode(), 600000).hex()


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


if db.local:

    @router.post("/login")
    def login(data: dict):
        email = str(data.get("email", "")).strip().lower()
        secret = str(data.get("password", ""))
        require(
            "@" in email and 8 <= len(secret) <= 256,
            "Enter email and at least eight password characters",
        )
        with db.engine.begin() as c:
            if email == "captain@local.test":
                require(
                    secrets.compare_digest(
                        secret.encode(), os.environ["LOCAL_PASSWORD"].encode()
                    ),
                    "Invalid credentials",
                    401,
                )
                account = "captain"
                if not c.scalar(
                    select(db.accounts.c.id).where(db.accounts.c.id == account)
                ):
                    c.execute(db.accounts.insert().values(id=account, email=email))
            elif data.get("signup"):
                account = uid()
                c.execute(
                    db.accounts.insert().values(
                        id=account, email=email, password=password(secret, account)
                    )
                )
            else:
                row = c.execute(
                    select(db.accounts).where(db.accounts.c.email == email)
                ).first()
                require(
                    row
                    and secrets.compare_digest(row.password, password(secret, row.id)),
                    "Invalid credentials",
                    401,
                )
                account = row.id
            token = secrets.token_urlsafe(32)
            c.execute(
                db.sessions.insert().values(
                    id=digest(token), account=account, expires=int(time.time()) + 43200
                )
            )
            return {"token": token}


def identity(credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer())):
    token = credentials.credentials
    with db.engine.begin() as c:
        if db.local:
            account = c.scalar(
                select(db.sessions.c.account).where(
                    db.sessions.c.id == digest(token),
                    db.sessions.c.expires > time.time(),
                )
            )
            captain = "captain"
        else:
            try:
                response = httpx.get(
                    os.environ["SUPABASE_URL"] + "/auth/v1/user",
                    headers={
                        "apikey": os.environ["SUPABASE_KEY"],
                        "Authorization": "Bearer " + token,
                    },
                    timeout=8,
                )
            except httpx.HTTPError:
                raise HTTPException(503, "Authentication unavailable")
            account = response.json()["id"] if response.status_code == 200 else None
            captain = os.environ["CAPTAIN_ID"]
        require(account, "Sign in again", 401)
        p = c.execute(select(db.players).where(db.players.c.account == account)).first()
        return dict(
            account=account,
            role="captain" if account == captain else "player",
            status="active" if account == captain else p.status if p else "new",
            player=p.id if p else None,
        )


def admin(user=Depends(identity)):
    require(user["role"] == "captain", "Captain only", 403)
    return user

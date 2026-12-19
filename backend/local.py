"""Run the local API without requiring PowerShell script execution."""

import os
import sys
from getpass import getpass
from secrets import token_urlsafe
from tempfile import TemporaryDirectory
from pathlib import Path

import uvicorn


def main():
    os.environ["LOCAL_AUTH"] = "1"
    if sys.argv[1:] == ["--check"]:
        with TemporaryDirectory() as folder:
            os.environ["DATABASE_URL"] = (
                "sqlite:///" + (Path(folder) / "check.db").as_posix()
            )
            os.environ["LOCAL_PASSWORD"] = token_urlsafe()
            from fastapi.testclient import TestClient
            from .main import app, engine

            try:
                with TestClient(app) as client:
                    response = client.post(
                        "/login",
                        json={
                            "email": "captain@local.test",
                            "password": os.environ["LOCAL_PASSWORD"],
                        },
                    )
                    response.raise_for_status()
                    print("IBA UNITED local API and captain login OK")
            finally:
                engine.dispose()
        return

    os.environ["DATABASE_URL"] = "sqlite:///footballiq.db"
    while True:
        password = getpass("Local captain password (8-256 characters): ")
        if 8 <= len(password) <= 256:
            break
        print("Enter between 8 and 256 characters.")
    os.environ["LOCAL_PASSWORD"] = password
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8010)


if __name__ == "__main__":
    main()

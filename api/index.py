"""Vercel preserves the public request path when rewriting to this function."""
import os
from fastapi import FastAPI

if os.getenv("VERCEL"):
    os.environ["LOCAL_AUTH"] = "0"

from backend.main import app as tracker

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", tracker)

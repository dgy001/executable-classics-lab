"""江南雨谱 · 江南文化记忆天气图."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app.disambiguation import explain_place_variants, resolve_person_mentions, resolve_place
from app.context_layers import catalog_summary
from app.graph import build_overview_sankey, build_timeline
from app.rain_atlas import build_rain_atlas
from app.root_finder import find_roots, list_origins, list_surnames, origin_provinces, surname_profile
from app.sh_api import api_status, enrich_from_library

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

APP_NAME = "江南雨谱 · 文化记忆天气图"
APP_VERSION = os.getenv("APP_VERSION", "3.0.0")
ENV = os.getenv("APP_ENV", "development")


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.url.path.startswith("/static/"):
            response.headers.setdefault("Cache-Control", "public, max-age=86400")
        return response


app = FastAPI(title=APP_NAME, version=APP_VERSION, docs_url="/api/docs" if ENV != "production" else None, redoc_url=None)
app.add_middleware(SecurityHeadersMiddleware)

# 若前后端同域部署可保持默认；跨域时在 .env 设 CORS_ORIGINS=https://your.domain
_cors = [o.strip() for o in os.getenv("CORS_ORIGINS", "").split(",") if o.strip()]
if _cors:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(ROOT / "static" / "index.html")


@app.get("/robots.txt")
async def robots() -> FileResponse:
    return FileResponse(ROOT / "static" / "robots.txt", media_type="text/plain")


@app.get("/favicon.svg")
async def favicon() -> FileResponse:
    return FileResponse(ROOT / "static" / "favicon.svg", media_type="image/svg+xml")


@app.get("/api/health")
async def health() -> dict:
    status = await api_status()
    return {
        "ok": True,
        "product": APP_NAME,
        "version": APP_VERSION,
        "env": ENV,
        "library_api": status,
        "stats": {
            "genealogy_works": 105000,
            "genealogy_texts": 14625,
            "person_authority": 1350000,
            "providers": 28,
            "official_resources": 81,
            "declared_records": "87亿+",
        },
    }


@app.get("/api/surnames")
async def surnames() -> dict:
    return {"items": list_surnames()}


@app.get("/api/origins")
async def origins(
    q: str | None = Query(None, description="地名关键词"),
    province: str | None = Query(None, description="省/直辖市"),
) -> dict:
    items = list_origins(q=q, province=province)
    return {"items": items, "provinces": origin_provinces(), "total": len(items)}


@app.get("/api/library-layers")
async def library_layers() -> dict:
    """Official dataset catalog used for place/era context matching."""
    return catalog_summary()


@app.get("/api/rain-atlas")
async def rain_atlas() -> dict:
    """Place × time cultural-memory cells for the immersive atlas."""
    return build_rain_atlas()


@app.get("/api/surname/{name}")
async def surname_detail(name: str) -> dict:
    profile = surname_profile(name)
    if not profile:
        raise HTTPException(404, f"姓氏「{name}」暂未收录演示支系")
    live = await enrich_from_library(name)
    return {**profile, "library": live}


@app.get("/api/root-find")
async def root_find(
    surname: str = Query(..., min_length=1, max_length=8, description="姓氏"),
    origin: str = Query(..., min_length=1, max_length=40, description="祖籍/迁出地"),
    destination: str = Query("上海", min_length=1, max_length=40, description="迁入地（默认可改）"),
) -> dict:
    result = find_roots(surname.strip(), origin.strip(), destination.strip() or "上海")
    live = await enrich_from_library(result.get("surname") or surname.strip())
    result["library"] = live
    result["place_resolution"] = resolve_place(origin.strip())
    result["destination_resolution"] = resolve_place((destination or "上海").strip())
    return result


@app.get("/api/sankey")
async def sankey(surname: str | None = None) -> dict:
    return build_overview_sankey(surname)


@app.get("/api/timeline")
async def timeline(surname: str | None = None, branch_id: str | None = None) -> dict:
    return build_timeline(surname=surname, branch_id=branch_id)


@app.get("/api/disambiguate/place")
async def disambiguate_place(q: str = Query(..., min_length=1)) -> dict:
    return {
        "query": q,
        "canonical": resolve_place(q),
        "variants": explain_place_variants(q),
    }


@app.get("/api/disambiguate/person")
async def disambiguate_person(
    name: str = Query(..., min_length=1),
    surname: str | None = None,
) -> dict:
    return resolve_person_mentions(name, surname=surname)


@app.exception_handler(Exception)
async def unhandled(_request: Request, exc: Exception):
    if ENV == "production":
        return JSONResponse(status_code=500, content={"detail": "服务暂时不可用，请稍后重试"})
    return JSONResponse(status_code=500, content={"detail": str(exc)})


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8787"))
    reload = ENV != "production" and os.getenv("RELOAD", "1") == "1"
    uvicorn.run("server:app", host=host, port=port, reload=reload)

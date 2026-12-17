"""文明迷宫：静态体验 + 实时 SPARQL 路径生成。"""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.graph_service import (
    DEMO_GRAPH,
    GraphLookupError,
    NoPathError,
    cached_game,
    live_game,
    live_search,
    local_search,
    probe,
)

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"

app = FastAPI(title="文明迷宫 API", version="0.1.0", redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5178", "http://localhost:5178"],
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class GameRequest(BaseModel):
    start: str = Field(min_length=1, max_length=40)
    target: str = Field(min_length=1, max_length=40)


@app.get("/api/health")
async def health() -> dict:
    return {
        "ok": True,
        "product": "文明迷宫",
        "sparql": await probe(),
        "cache": True,
        "stats": DEMO_GRAPH["stats"],
        "boundary": "演示图已逐边核验；任意人物路径依赖实时开放图谱的连通性。",
    }


@app.get("/api/demo")
async def demo() -> dict:
    return DEMO_GRAPH


@app.get("/api/search")
async def search(q: str = Query(..., min_length=1, max_length=40)) -> dict:
    cached = local_search(q)
    if cached:
        return {"items": cached, "mode": "verified-cache"}
    try:
        items = await live_search(q)
        return {"items": items, "mode": "live-sparql"}
    except GraphLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@app.post("/api/games")
async def create_game(request: GameRequest) -> dict:
    start = request.start.strip()
    target = request.target.strip()
    if start == target:
        raise HTTPException(status_code=422, detail="起点和终点需要是不同人物")

    cached = cached_game(start, target)
    if cached:
        return cached

    try:
        return await live_game(start, target)
    except NoPathError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except GraphLookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/")
    async def index() -> FileResponse:
        return FileResponse(DIST / "index.html")

    @app.get("/{path:path}")
    async def spa(path: str) -> FileResponse:
        target = DIST / path
        if target.is_file() and DIST in target.resolve().parents:
            return FileResponse(target)
        return FileResponse(DIST / "index.html")
else:
    @app.get("/")
    async def unbuilt() -> dict:
        return {"detail": "前端尚未构建，请运行 npm run dev 或 npm run build"}

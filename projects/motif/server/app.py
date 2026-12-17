#!/usr/bin/env python3
"""Local MOTIF HTTP server: runtime CBDB search API plus built Vite assets."""

from __future__ import annotations

import argparse
import json
import mimetypes
import socket
import traceback
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from creative_engine import AIResponseError, AIUnavailable, CreativeEngine
from query_engine import MotifEngine, MotifQueryError, PROJECT_ROOT, SearchCancelled

DIST_DIR = PROJECT_ROOT / "dist"
MAX_REQUEST_BYTES = 128 * 1024


class MotifHandler(BaseHTTPRequestHandler):
    engine: MotifEngine
    creative: CreativeEngine
    api_only = False

    def log_message(self, format: str, *args: object) -> None:
        print(f"[motif] {self.address_string()} {format % args}")

    def client_disconnected(self) -> bool:
        try:
            return self.connection.recv(1, socket.MSG_PEEK | socket.MSG_DONTWAIT) == b""
        except BlockingIOError:
            return False
        except OSError:
            return True

    def send_json(self, status: int, payload: dict, head_only: bool = False) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "http://127.0.0.1:4193")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Access-Control-Allow-Origin", "http://127.0.0.1:4193")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/health":
            payload = self.engine.health()
            payload["ai"] = self.creative.status()
            self.send_json(HTTPStatus.OK, payload)
            return
        if path == "/api/ai/status":
            self.send_json(HTTPStatus.OK, self.creative.status())
            return
        if path.startswith("/api/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "没有找到请求入口"})
            return
        if self.api_only:
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "当前服务只提供数据查询"})
            return
        self.serve_asset(path)

    def do_HEAD(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/health":
            payload = self.engine.health()
            payload["ai"] = self.creative.status()
            self.send_json(HTTPStatus.OK, payload, head_only=True)
            return
        if path.startswith("/api/") or self.api_only:
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "没有找到请求入口"}, head_only=True)
            return
        self.serve_asset(path, head_only=True)

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        if path not in {"/api/search", "/api/untold", "/api/research", "/api/story", "/api/ai/config"}:
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "没有找到请求入口"})
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "请求长度无效"})
            return
        if content_length <= 0 or content_length > MAX_REQUEST_BYTES:
            self.send_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, {"error": "请求内容过大"})
            return
        try:
            payload = json.loads(self.rfile.read(content_length))
            if not isinstance(payload, dict):
                raise MotifQueryError("请求必须是结构化对象")
            if path == "/api/search":
                result = self.engine.search(payload, cancelled=self.client_disconnected)
            elif path == "/api/untold":
                if str(payload.get("prompt") or "").strip():
                    interpretation = self.creative.interpret_untold(payload)
                    result = self.engine.search_untold(interpretation["query"])
                    result["interpretation"] = interpretation
                else:
                    result = self.engine.search_untold(payload)
            elif path == "/api/research":
                result = self.creative.research(payload)
            elif path == "/api/story":
                result = self.creative.story(payload)
            else:
                result = self.creative.configure(payload)
        except json.JSONDecodeError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "请求内容不是有效的结构化数据"})
            return
        except MotifQueryError as exc:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return
        except AIUnavailable as exc:
            self.send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"error": str(exc)})
            return
        except AIResponseError as exc:
            self.send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc)})
            return
        except SearchCancelled:
            if not self.client_disconnected():
                self.send_json(HTTPStatus.REQUEST_TIMEOUT, {"error": "关系搜索已停止"})
            return
        except Exception as exc:  # keep local server responsive, but expose no traceback to UI
            print(f"[motif] {path} failure: {type(exc).__name__}: {exc}")
            traceback.print_exc()
            self.send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": "运行时请求失败，请查看本机服务日志"})
            return
        try:
            self.send_json(HTTPStatus.OK, result)
        except (BrokenPipeError, ConnectionResetError):
            return

    def serve_asset(self, request_path: str, head_only: bool = False) -> None:
        if not DIST_DIR.exists():
            self.send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"error": "dist not built; run npm run build"})
            return
        relative = request_path.lstrip("/") or "index.html"
        candidate = (DIST_DIR / relative).resolve()
        if DIST_DIR.resolve() not in candidate.parents and candidate != DIST_DIR.resolve():
            self.send_error(HTTPStatus.FORBIDDEN)
            return
        if not candidate.is_file():
            candidate = DIST_DIR / "index.html"
        body = candidate.read_bytes()
        content_type = mimetypes.guess_type(candidate.name)[0] or "application/octet-stream"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache" if candidate.name == "index.html" else "public, max-age=3600")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4193)
    parser.add_argument("--api-only", action="store_true")
    args = parser.parse_args()

    engine = MotifEngine()
    MotifHandler.engine = engine
    MotifHandler.creative = CreativeEngine(engine)
    MotifHandler.api_only = args.api_only
    server = ThreadingHTTPServer((args.host, args.port), MotifHandler)
    print(f"MOTIF runtime query server: http://{args.host}:{args.port}")
    print(f"CBDB snapshot: {engine.db_path}")
    print(f"BIOG_MAIN rows: {engine.people_count}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

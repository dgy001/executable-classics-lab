#!/usr/bin/env python3
"""Grounded CBDB research and AI-assisted historical fiction for MOTIF."""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from query_engine import MotifEngine, MotifQueryError


APP_SUPPORT = Path.home() / "Library" / "Application Support" / "MOTIF"
AI_CONFIG_PATH = APP_SUPPORT / "ai-config.json"
CACHE_DIR = Path.home() / "Library" / "Caches" / "MOTIF" / "creative"
MAX_AI_FACT_CHARS = 8_000
MAX_STORY_FACT_CHARS = 14_000
CODEX_BINARY = Path(os.environ.get("CODEX_BINARY") or shutil.which("codex") or "/Applications/ChatGPT.app/Contents/Resources/codex")
CODEX_HOME_PATH = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")
CODEX_WORKDIR = CACHE_DIR / "codex-workspace"
CODEX_MODEL = "gpt-5.6-luna"
CODEX_REASONING_EFFORT = "medium"
CODEX_REASONING_LABEL = "中等 · 均衡"
CODEX_OUTLINE_TIMEOUT = 480
CODEX_STORY_TIMEOUT = 720
RESEARCH_SCHEMA_PATH = Path(__file__).with_name("research_output_schema.json")
UNTOLD_INTENT_SCHEMA_PATH = Path(__file__).with_name("untold_intent_schema.json")
STORY_OUTLINE_SCHEMA_PATH = Path(__file__).with_name("story_outline_schema.json")
GEMINI_API_BASE = os.environ.get("MOTIF_GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta").rstrip("/")
GEMINI_OUTLINE_MODEL = os.environ.get("MOTIF_GEMINI_MODEL", "gemini-3.7-flash")
GEMINI_THINKING_LEVEL = "medium"
GEMINI_KEYCHAIN_SERVICE = "com.codex.motif.gemini"
GEMINI_KEYCHAIN_ACCOUNTS = ("outline-primary", "outline-fallback")


class AIUnavailable(RuntimeError):
    pass


class AIResponseError(RuntimeError):
    pass


@dataclass(frozen=True)
class GeminiOutlineConfig:
    base_url: str
    model: str
    thinking_level: str
    api_keys: tuple[str, ...]

    @property
    def public(self) -> dict[str, Any]:
        return {
            "ready": bool(self.api_keys),
            "provider": "故事大纲模型",
            "model": self.model,
            "thinkingLevel": "中等",
            "fallbackReady": len(self.api_keys) > 1,
        }


@dataclass(frozen=True)
class AIConfig:
    provider: str
    base_url: str
    model: str
    api_key: str = ""

    @property
    def is_ollama(self) -> bool:
        return self.provider == "ollama" or self.base_url.rstrip("/").endswith(":11434")

    @property
    def is_codex(self) -> bool:
        return self.provider == "codex-luna"

    @property
    def public(self) -> dict[str, Any]:
        if self.is_codex:
            return {
                "ready": True,
                "provider": "本机创作模型",
                "baseUrl": "当前登录态",
                "model": self.model,
                "thinkingLevel": CODEX_REASONING_LABEL,
                "hasApiKey": False,
            }
        return {
            "ready": True,
            "provider": self.provider,
            "baseUrl": self.base_url,
            "model": self.model,
            "hasApiKey": bool(self.api_key),
        }


def _json_request(url: str, payload: dict[str, Any] | None, headers: dict[str, str], timeout: int) -> dict[str, Any]:
    body = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(url, data=body, headers=headers, method="GET" if payload is None else "POST")
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            parsed = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise AIUnavailable(f"模型服务返回状态码 {exc.code}") from exc
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise AIUnavailable("无法连接模型服务") from exc
    except json.JSONDecodeError as exc:
        raise AIResponseError("模型服务没有返回有效的结构化数据") from exc
    if not isinstance(parsed, dict):
        raise AIResponseError("模型服务响应格式不受支持")
    return parsed


def _strip_json_fence(text: str) -> str:
    cleaned = text.strip()
    match = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", cleaned, flags=re.DOTALL | re.IGNORECASE)
    return match.group(1).strip() if match else cleaned


def _clean_generated_text(text: str) -> str:
    cleaned = text.replace("\x00", "").strip()
    trailing = re.search(r"([。！？…」』）”])([^。！？…」』）”]{1,24})$", cleaned)
    if trailing and re.search(r"[^\u0000-\u024f\u3000-\u303f\u3400-\u9fff\U00020000-\U0002fa1f]", trailing.group(2)):
        cleaned = cleaned[: trailing.start(2)].rstrip()
    return cleaned


def _keychain_secret(account: str) -> str:
    try:
        completed = subprocess.run(
            ["security", "find-generic-password", "-a", account, "-s", GEMINI_KEYCHAIN_SERVICE, "-w"],
            text=True,
            capture_output=True,
            check=False,
            timeout=8,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return completed.stdout.strip() if completed.returncode == 0 else ""


class GeminiOutlineClient:
    def __init__(self, config: GeminiOutlineConfig):
        self.config = config

    def complete_json(self, system: str, user: str, *, timeout: int = 600) -> dict[str, Any]:
        if not self.config.api_keys:
            raise AIUnavailable("故事大纲模型的密钥尚未配置")
        model_name = urllib.parse.quote(self.config.model, safe="")
        endpoint = f"{self.config.base_url}/models/{model_name}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {
                "thinkingConfig": {"thinkingLevel": self.config.thinking_level},
                "maxOutputTokens": 3600,
                "responseFormat": {"text": {"mimeType": "APPLICATION_JSON"}},
            },
        }

        def parse_response(body: dict[str, Any]) -> dict[str, Any] | None:
            text_parts: list[str] = []
            candidates = body.get("candidates") if isinstance(body.get("candidates"), list) else []
            for candidate in candidates:
                if not isinstance(candidate, dict):
                    continue
                content = candidate.get("content") if isinstance(candidate.get("content"), dict) else {}
                for part in content.get("parts", []):
                    if isinstance(part, dict) and str(part.get("text") or "").strip():
                        text_parts.append(str(part["text"]))
            if not text_parts:
                return None
            try:
                parsed = json.loads(_strip_json_fence("\n".join(text_parts)))
            except json.JSONDecodeError:
                return None
            return parsed if isinstance(parsed, dict) else None

        def http_issue(exc: urllib.error.HTTPError) -> tuple[str, int, int]:
            retry_after = 0
            try:
                error_body = exc.read().decode("utf-8", "replace")
                retry_match = re.search(r"retry in ([0-9.]+)s", error_body, flags=re.IGNORECASE)
                if retry_match:
                    retry_after = max(1, round(float(retry_match.group(1))))
            except (OSError, ValueError):
                pass
            return "http", exc.code, retry_after

        def request_once(api_key: str) -> tuple[dict[str, Any] | None, tuple[str, int, int]]:
            request = urllib.request.Request(
                endpoint,
                data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=timeout) as response:
                    body = json.loads(response.read().decode("utf-8"))
            except urllib.error.HTTPError as exc:
                return None, http_issue(exc)
            except (urllib.error.URLError, TimeoutError, OSError):
                return None, ("connection", 0, 0)
            except json.JSONDecodeError:
                return None, ("response", 0, 0)
            if not isinstance(body, dict):
                return None, ("response", 0, 0)
            parsed = parse_response(body)
            return (parsed, ("ok", 0, 0)) if parsed is not None else (None, ("response", 0, 0))

        status_codes: list[int] = []
        retry_seconds: list[int] = []
        connection_failed = False
        for api_key in self.config.api_keys:
            parsed, issue = request_once(api_key)
            if parsed is not None:
                return parsed
            kind, status_code, retry_after = issue
            if kind == "http":
                status_codes.append(status_code)
                if retry_after:
                    retry_seconds.append(retry_after)
            elif kind == "connection":
                connection_failed = True
        if retry_seconds:
            raise AIUnavailable(f"故事大纲模型请求过多，请等待约 {max(retry_seconds)} 秒后重试")
        if status_codes and all(code in {400, 401, 403} for code in status_codes):
            raise AIUnavailable("两枚故事大纲模型密钥都未通过接口验证")
        if connection_failed:
            raise AIUnavailable("暂时无法连接故事大纲模型，两枚密钥均已尝试")
        if status_codes:
            raise AIUnavailable("故事大纲模型暂时不可用，两枚密钥均已尝试")
        raise AIResponseError("故事大纲模型没有返回可用的大纲")


class AIClient:
    def __init__(self, config: AIConfig):
        self.config = config

    def complete(
        self,
        system: str,
        user: str,
        *,
        json_mode: bool,
        max_tokens: int,
        temperature: float,
        timeout: int,
        schema_path: Path | None = None,
    ) -> str:
        if self.config.is_codex:
            return self._complete_with_codex(system, user, json_mode=json_mode, timeout=timeout, schema_path=schema_path)

        base = self.config.base_url.rstrip("/")
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"

        if self.config.is_ollama:
            response = _json_request(
                f"{base}/api/chat",
                {
                    "model": self.config.model,
                    "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                    "stream": False,
                    "think": False,
                    "format": "json" if json_mode else "",
                    "options": {"temperature": temperature, "num_predict": max_tokens, "num_ctx": 16384},
                },
                headers,
                timeout,
            )
            content = response.get("message", {}).get("content")
        else:
            endpoint = f"{base}/chat/completions" if base.endswith("/v1") else f"{base}/v1/chat/completions"
            payload: dict[str, Any] = {
                "model": self.config.model,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "temperature": temperature,
                "max_tokens": max_tokens,
            }
            if json_mode:
                payload["response_format"] = {"type": "json_object"}
            response = _json_request(endpoint, payload, headers, timeout)
            choices = response.get("choices")
            content = choices[0].get("message", {}).get("content") if isinstance(choices, list) and choices else None
        if not isinstance(content, str) or not content.strip():
            raise AIResponseError("模型服务没有返回正文")
        return content.strip()

    def _complete_with_codex(
        self,
        system: str,
        user: str,
        *,
        json_mode: bool,
        timeout: int,
        schema_path: Path | None,
    ) -> str:
        if not CODEX_BINARY.is_file():
            raise AIUnavailable("没有找到本机模型命令")
        if not (CODEX_HOME_PATH / "auth.json").is_file():
            raise AIUnavailable("没有找到当前用户的模型登录状态，请先完成登录")
        output_schema = schema_path or RESEARCH_SCHEMA_PATH
        if json_mode and not output_schema.is_file():
            raise AIUnavailable("模型输出约束文件缺失")

        CODEX_WORKDIR.mkdir(parents=True, exist_ok=True)
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(prefix="codex-final-", suffix=".txt", dir=CACHE_DIR, delete=False) as handle:
            output_path = Path(handle.name)
        prompt = (
            "以下规则具有最高优先级。不要调用工具，不要搜索网络，不要读取工作区；"
            "只依据任务输入直接给出最终答案。\n\n"
            f"【角色与约束】\n{system}\n\n【任务输入】\n{user}"
        )
        command = [
            str(CODEX_BINARY),
            "exec",
            "--ignore-user-config",
            "--model",
            self.config.model,
            "--sandbox",
            "read-only",
            "--skip-git-repo-check",
            "--ephemeral",
            "--color",
            "never",
            "-C",
            str(CODEX_WORKDIR),
            "-c",
            f'model_reasoning_effort="{CODEX_REASONING_EFFORT}"',
        ]
        if json_mode:
            command.extend(["--output-schema", str(output_schema)])
        command.extend(["--output-last-message", str(output_path), "-"])
        environment = os.environ.copy()
        environment["HOME"] = str(Path.home())
        environment["CODEX_HOME"] = str(CODEX_HOME_PATH)
        try:
            completed = subprocess.run(
                command,
                input=prompt,
                text=True,
                capture_output=True,
                check=False,
                timeout=timeout,
                env=environment,
            )
            if completed.returncode != 0:
                raise AIUnavailable(f"本机模型调用失败（退出状态 {completed.returncode}）")
            content = output_path.read_text(encoding="utf-8").strip()
            if not content:
                raise AIResponseError("本机模型没有返回正文")
            return content
        except subprocess.TimeoutExpired as exc:
            raise AIUnavailable(f"本机模型在 {timeout} 秒内没有完成") from exc
        except OSError as exc:
            raise AIUnavailable("无法启动本机模型") from exc
        finally:
            output_path.unlink(missing_ok=True)


class CreativeEngine:
    def __init__(self, motif: MotifEngine):
        self.motif = motif
        APP_SUPPORT.mkdir(parents=True, exist_ok=True)
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        CODEX_WORKDIR.mkdir(parents=True, exist_ok=True)

    def config(self) -> AIConfig | None:
        env_base = os.environ.get("LUNA_BASE_URL") or os.environ.get("OPENAI_BASE_URL")
        env_model = os.environ.get("LUNA_MODEL") or os.environ.get("OPENAI_MODEL")
        if env_base and env_model:
            return AIConfig("luna", env_base, env_model, os.environ.get("LUNA_API_KEY") or os.environ.get("OPENAI_API_KEY", ""))
        if AI_CONFIG_PATH.exists():
            try:
                value = json.loads(AI_CONFIG_PATH.read_text(encoding="utf-8"))
                if value.get("baseUrl") and value.get("model"):
                    return AIConfig(
                        str(value.get("provider") or "luna"),
                        str(value["baseUrl"]),
                        str(value["model"]),
                        str(value.get("apiKey") or ""),
                    )
            except (OSError, json.JSONDecodeError):
                pass
        if CODEX_BINARY.is_file() and (CODEX_HOME_PATH / "auth.json").is_file():
            return AIConfig("codex-luna", "codex://current-login", CODEX_MODEL)
        return None

    def outline_config(self) -> GeminiOutlineConfig:
        env_keys = [
            os.environ.get("MOTIF_GEMINI_API_KEY", "").strip(),
            os.environ.get("MOTIF_GEMINI_API_KEY_FALLBACK", "").strip(),
        ]
        keychain_keys = [_keychain_secret(account) for account in GEMINI_KEYCHAIN_ACCOUNTS]
        keys: list[str] = []
        for value in [*env_keys, *keychain_keys]:
            if value and value not in keys:
                keys.append(value)
        return GeminiOutlineConfig(
            base_url=GEMINI_API_BASE,
            model=GEMINI_OUTLINE_MODEL,
            thinking_level=GEMINI_THINKING_LEVEL,
            api_keys=tuple(keys),
        )

    def status(self) -> dict[str, Any]:
        config = self.config()
        if not config:
            status = {"ready": False, "provider": "未配置", "baseUrl": "", "model": "", "hasApiKey": False}
        else:
            status = config.public
        status["outline"] = {
            "ready": bool(config),
            "provider": "本机大纲模型",
            "model": config.model if config else "",
            "thinkingLevel": CODEX_REASONING_LABEL if config and config.is_codex else "中等",
            "fallbackReady": False,
        }
        return status

    def configure(self, request: dict[str, Any]) -> dict[str, Any]:
        provider = str(request.get("provider") or "luna").strip().lower()
        base_url = str(request.get("baseUrl") or "").strip().rstrip("/")
        model = str(request.get("model") or "").strip()
        api_key = str(request.get("apiKey") or "").strip()
        parsed = urllib.parse.urlparse(base_url)
        if provider not in {"luna", "openai-compatible", "ollama"}:
            raise MotifQueryError("模型服务类型不受支持")
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise MotifQueryError("模型服务地址无效")
        if not model or len(model) > 160:
            raise MotifQueryError("请填写模型名称")
        if not api_key and AI_CONFIG_PATH.exists():
            try:
                previous = json.loads(AI_CONFIG_PATH.read_text(encoding="utf-8"))
                if previous.get("baseUrl") == base_url:
                    api_key = str(previous.get("apiKey") or "")
            except (OSError, json.JSONDecodeError):
                pass
        config = AIConfig(provider, base_url, model, api_key)
        answer = AIClient(config).complete(
            "你是连接测试器。",
            "只回复：连接成功",
            json_mode=False,
            max_tokens=16,
            temperature=0,
            timeout=30,
        )
        if "成功" not in answer and "ok" not in answer.lower():
            raise AIResponseError("模型已响应，但连接测试结果异常")
        APP_SUPPORT.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=APP_SUPPORT, delete=False) as handle:
            json.dump(
                {"provider": provider, "baseUrl": base_url, "model": model, "apiKey": api_key},
                handle,
                ensure_ascii=False,
            )
            temp_path = Path(handle.name)
        os.chmod(temp_path, 0o600)
        temp_path.replace(AI_CONFIG_PATH)
        return config.public

    def interpret_untold(self, request: dict[str, Any]) -> dict[str, Any]:
        prompt = re.sub(r"\s+", " ", str(request.get("prompt") or "")).strip()
        if len(prompt) < 4:
            raise MotifQueryError("请至少描述一句你想寻找的历史人物")
        if len(prompt) > 1200:
            raise MotifQueryError("人物描述不能超过一千二百个字")
        config = self.config()
        if not config:
            raise AIUnavailable("没有找到已登录的本机智能模型")

        cache_key = hashlib.sha256(
            json.dumps(
                {"version": 3, "prompt": prompt, "provider": config.provider, "model": config.model},
                ensure_ascii=False,
                sort_keys=True,
            ).encode("utf-8")
        ).hexdigest()[:20]
        cache_path = CACHE_DIR / f"untold-intent-{cache_key}.json"
        if cache_path.exists():
            try:
                cached = json.loads(cache_path.read_text(encoding="utf-8"))
                cached["cached"] = True
                cached["ai"] = config.public
                return cached
            except (OSError, json.JSONDecodeError):
                pass

        system = """你是一位历史影视选题检索员。你的唯一任务是把用户的一句话翻译成历代人物资料库支持的检索条件，不找人物、不编故事、不补史实。
时代可选：不限时代、秦汉、汉代、三国、晋代、南北朝、隋代、唐代、五代十国、宋代、辽代、金代、元代、明代、清代、民国。
地点先判断江南、中原、岭南；江南、中原、岭南本身只能写入 region，placeKeyword 必须留空。只有用户说了更具体的州县或省域时，才把那个具体原词写入 placeKeyword。未提及的维度必须保持不限或宽松，不能擅自加限制。
“命运反复、跌宕、巨大转折”可提高人生转折门槛；“史料丰富、可考”可提高来源门槛；“关系复杂、阵营、家族、师友”要求人物关系；“远行、流徙、迁居、跨地域”优先迁徙。
如果用户明确说“被贬后又升官、贬谪后复起、几起几落”这一类职业事件序列，careerPattern 必须写“贬后再升”，minimumCareerCycles 必须保留用户说的次数；这不是普通人生转折，minimumTurningPoints 保持宽松，绝不能用人生节点总数替代。没有明确说这种序列时，careerPattern 写“不限”，minimumCareerCycles 写 0。
summary 用一句自然中文复述你真正采用的条件；priorities 只列用户明确表达的偏好。所有输出必须是中文。"""
        user = json.dumps(
            {
                "用户描述": prompt,
                "要求": "只做条件理解。没有说到的条件不要替用户收窄；地点关键词保留原词；低知名度是系统默认排序目标，无需把它伪装成硬筛选。",
            },
            ensure_ascii=False,
        )
        content = AIClient(config).complete(
            system,
            user,
            json_mode=True,
            max_tokens=800,
            temperature=0.1,
            timeout=150,
            schema_path=UNTOLD_INTENT_SCHEMA_PATH,
        )
        try:
            parsed = json.loads(_strip_json_fence(content))
        except json.JSONDecodeError as exc:
            raise AIResponseError("本机智能没有返回可校验的检索条件") from exc
        if not isinstance(parsed, dict):
            raise AIResponseError("本机智能返回的检索条件格式不正确")

        place_keyword = str(parsed.get("placeKeyword") or "").strip()[:24]
        if place_keyword in {"江南", "江南地区", "中原", "中原地区", "岭南", "岭南地区", "不限地点"}:
            place_keyword = ""
        career_pattern = str(parsed.get("careerPattern") or "不限")
        minimum_career_cycles = int(parsed.get("minimumCareerCycles") or 0)
        if re.search(r"(?:被?贬|贬谪|謫|左迁|左遷).{0,12}(?:再|又|复|復|重新)?.{0,5}(?:升官|升迁|升遷|复起|復起|起复|起復)", prompt):
            career_pattern = "贬后再升"
            count_match = re.search(r"([0-9一二三四五六七八九十两兩]+)\s*次", prompt)
            if count_match:
                raw_count = count_match.group(1)
                chinese_counts = {"一": 1, "二": 2, "两": 2, "兩": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10}
                minimum_career_cycles = int(raw_count) if raw_count.isdigit() else chinese_counts.get(raw_count, minimum_career_cycles)
        if career_pattern == "贬后再升":
            minimum_career_cycles = max(1, min(10, minimum_career_cycles))
        query = {
            "dynasty": str(parsed.get("dynasty") or "不限时代"),
            "region": str(parsed.get("region") or "不限地点"),
            "gender": str(parsed.get("gender") or "不限性别"),
            "placeKeyword": place_keyword,
            "minimumTurningPoints": 2 if career_pattern == "贬后再升" else int(parsed.get("minimumTurningPoints") or 2),
            "minimumSources": int(parsed.get("minimumSources") or 1),
            "requireRelations": bool(parsed.get("requireRelations")),
            "preferMigration": bool(parsed.get("preferMigration")),
            "careerPattern": career_pattern,
            "minimumCareerCycles": minimum_career_cycles,
        }
        self.motif.validate_untold_request(query)
        priorities = [str(item).strip()[:60] for item in parsed.get("priorities", []) if str(item).strip()][:5]
        payload = {
            "prompt": prompt,
            "summary": str(parsed.get("summary") or "按你的描述寻找真实人物").strip()[:240],
            "priorities": priorities or ["寻找故事性高、史料可回查的长尾人物"],
            "query": query,
            "ai": config.public,
            "cached": False,
        }
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=CACHE_DIR, delete=False) as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
            temporary_path = Path(handle.name)
        temporary_path.replace(cache_path)
        return payload

    @staticmethod
    def _rows(db: sqlite3.Connection, sql: str, params: tuple[Any, ...]) -> list[dict[str, Any]]:
        cursor = db.execute(sql, params)
        columns = [item[0] for item in cursor.description]
        return [dict(zip(columns, row, strict=True)) for row in cursor.fetchall()]

    @staticmethod
    def _clean(value: Any) -> Any:
        if isinstance(value, str):
            value = re.sub(r"\s+", " ", value).strip()
            return value or None
        return value

    def _fact(self, person: dict[str, Any], category: str, index: int, statement: str, row: dict[str, Any]) -> dict[str, Any]:
        source_id = int(row.get("sourceId") or 0)
        source = self._clean(row.get("sourceTitle")) or "历代人物资料库未注明来源"
        pages = self._clean(row.get("pages")) or "—"
        return {
            "id": f"P{person['id']}-{category.upper()}-{index + 1}",
            "personId": person["id"],
            "personName": person["name"],
            "category": category,
            "statement": statement[:420],
            "year": row.get("year"),
            "firstYear": row.get("firstYear"),
            "lastYear": row.get("lastYear"),
            "source": source[:180],
            "pages": pages,
            "coordinate": f"{row.get('tableName', category)} · person {person['id']} · source {source_id}",
            "notes": (self._clean(row.get("notes")) or "")[:320] or None,
            "counterpartId": row.get("counterpartId"),
        }

    def build_dossier(self, person_ids: list[int]) -> dict[str, Any]:
        placeholders = ",".join("?" for _ in person_ids)
        params = tuple(person_ids)
        with self.motif.connect() as db:
            people_rows = self._rows(
                db,
                f"""
                SELECT b.c_personid AS id, COALESCE(b.c_name_chn, b.c_name, '未详') AS name,
                       b.c_birthyear AS birth, b.c_deathyear AS death, b.c_index_year AS indexYear,
                       b.c_fl_earliest_year AS activeFrom, b.c_fl_latest_year AS activeTo,
                       d.c_dynasty_chn AS dynasty, a.c_name_chn AS origin, b.c_notes AS notes,
                       b.c_index_year_source_id AS sourceId, t.c_title_chn AS sourceTitle,
                       t.c_pages AS pages
                FROM BIOG_MAIN b
                LEFT JOIN DYNASTIES d ON d.c_dy=b.c_dy
                LEFT JOIN ADDR_CODES a ON a.c_addr_id=b.c_index_addr_id
                LEFT JOIN TEXT_CODES t ON t.c_textid=b.c_index_year_source_id
                WHERE b.c_personid IN ({placeholders})
                """,
                params,
            )
            if len(people_rows) != len(person_ids):
                raise MotifQueryError("一个或多个人物编号不在当前资料快照中")
            people_by_id = {int(item["id"]): item for item in people_rows}

            query_specs = {
                "addresses": f"""
                    SELECT ad.c_personid AS personId, at.c_addr_desc_chn AS kind, ac.c_name_chn AS label,
                           ad.c_firstyear AS firstYear, ad.c_lastyear AS lastYear, ad.c_source AS sourceId,
                           tx.c_title_chn AS sourceTitle, ad.c_pages AS pages, ad.c_notes AS notes,
                           'BIOG_ADDR_DATA' AS tableName
                    FROM BIOG_ADDR_DATA ad
                    LEFT JOIN BIOG_ADDR_CODES at ON at.c_addr_type=ad.c_addr_type
                    LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=ad.c_addr_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=ad.c_source
                    WHERE ad.c_personid IN ({placeholders}) AND COALESCE(ad.c_delete,0)=0
                    ORDER BY ad.c_personid, ad.c_sequence
                """,
                "offices": f"""
                    SELECT po.c_personid AS personId, oc.c_office_chn AS label, ac.c_name_chn AS place,
                           po.c_firstyear AS firstYear, po.c_lastyear AS lastYear, po.c_source AS sourceId,
                           tx.c_title_chn AS sourceTitle, po.c_pages AS pages, po.c_notes AS notes,
                           'POSTED_TO_OFFICE_DATA' AS tableName
                    FROM POSTED_TO_OFFICE_DATA po
                    LEFT JOIN OFFICE_CODES oc ON oc.c_office_id=po.c_office_id
                    LEFT JOIN POSTED_TO_ADDR_DATA pa ON pa.c_posting_id=po.c_posting_id AND pa.c_personid=po.c_personid AND pa.c_office_id=po.c_office_id
                    LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=pa.c_addr_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=po.c_source
                    WHERE po.c_personid IN ({placeholders})
                    ORDER BY po.c_personid, po.c_firstyear, po.c_sequence
                """,
                "events": f"""
                    SELECT ev.c_personid AS personId, COALESCE(ev.c_event, ec.c_event_name_chn) AS label,
                           ac.c_name_chn AS place, ev.c_year AS year, ev.c_source AS sourceId,
                           tx.c_title_chn AS sourceTitle, ev.c_pages AS pages,
                           COALESCE(ev.c_notes, ec.c_event_notes) AS notes, 'EVENTS_DATA' AS tableName
                    FROM EVENTS_DATA ev
                    LEFT JOIN EVENT_CODES ec ON ec.c_event_code=ev.c_event_code
                    LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=ev.c_addr_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=ev.c_source
                    WHERE ev.c_personid IN ({placeholders})
                    ORDER BY ev.c_personid, ev.c_year, ev.c_sequence
                """,
                "entries": f"""
                    SELECT en.c_personid AS personId, ec.c_entry_desc_chn AS label, ac.c_name_chn AS place,
                           en.c_year AS year, en.c_age AS age, en.c_exam_rank AS detail,
                           en.c_source AS sourceId, tx.c_title_chn AS sourceTitle, en.c_pages AS pages,
                           en.c_notes AS notes, 'ENTRY_DATA' AS tableName
                    FROM ENTRY_DATA en
                    LEFT JOIN ENTRY_CODES ec ON ec.c_entry_code=en.c_entry_code
                    LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=en.c_entry_addr_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=en.c_source
                    WHERE en.c_personid IN ({placeholders})
                    ORDER BY en.c_personid, en.c_year, en.c_sequence
                """,
                "statuses": f"""
                    SELECT st.c_personid AS personId, sc.c_status_desc_chn AS label, st.c_supplement AS detail,
                           st.c_firstyear AS firstYear, st.c_lastyear AS lastYear, st.c_source AS sourceId,
                           tx.c_title_chn AS sourceTitle, st.c_pages AS pages, st.c_notes AS notes,
                           'STATUS_DATA' AS tableName
                    FROM STATUS_DATA st
                    LEFT JOIN STATUS_CODES sc ON sc.c_status_code=st.c_status_code
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=st.c_source
                    WHERE st.c_personid IN ({placeholders})
                    ORDER BY st.c_personid, st.c_firstyear, st.c_sequence
                """,
                "texts": f"""
                    SELECT bt.c_personid AS personId, tc.c_title_chn AS label, rc.c_role_desc_chn AS role,
                           bt.c_year AS year, bt.c_source AS sourceId, tx.c_title_chn AS sourceTitle,
                           bt.c_pages AS pages, bt.c_notes AS notes, 'BIOG_TEXT_DATA' AS tableName
                    FROM BIOG_TEXT_DATA bt
                    LEFT JOIN TEXT_CODES tc ON tc.c_textid=bt.c_textid
                    LEFT JOIN TEXT_ROLE_CODES rc ON rc.c_role_id=bt.c_role_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=bt.c_source
                    WHERE bt.c_personid IN ({placeholders})
                    ORDER BY bt.c_personid, bt.c_year
                """,
                "sources": f"""
                    SELECT bs.c_personid AS personId, tc.c_title_chn AS label, bs.c_main_source AS mainSource,
                           bs.c_textid AS sourceId, tc.c_title_chn AS sourceTitle, bs.c_pages AS pages,
                           bs.c_notes AS notes, 'BIOG_SOURCE_DATA' AS tableName
                    FROM BIOG_SOURCE_DATA bs
                    LEFT JOIN TEXT_CODES tc ON tc.c_textid=bs.c_textid
                    WHERE bs.c_personid IN ({placeholders})
                    ORDER BY bs.c_personid, bs.c_main_source DESC
                """,
                "associations": f"""
                    SELECT ad.c_personid AS personId, ac.c_assoc_desc_chn AS relation,
                           COALESCE(other.c_name_chn, other.c_name, '未详') AS counterpart,
                           ad.c_assoc_id AS counterpartId, ad.c_assoc_first_year AS year,
                           ad.c_source AS sourceId, tx.c_title_chn AS sourceTitle, ad.c_pages AS pages,
                           ad.c_notes AS notes, 'ASSOC_DATA' AS tableName
                    FROM ASSOC_DATA ad
                    LEFT JOIN ASSOC_CODES ac ON ac.c_assoc_code=ad.c_assoc_code
                    LEFT JOIN BIOG_MAIN other ON other.c_personid=ad.c_assoc_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=ad.c_source
                    WHERE ad.c_personid IN ({placeholders})
                    ORDER BY ad.c_personid, ad.c_assoc_first_year
                """,
                "kinships": f"""
                    SELECT kd.c_personid AS personId, kc.c_kinrel_chn AS relation,
                           COALESCE(other.c_name_chn, other.c_name, '未详') AS counterpart,
                           kd.c_kin_id AS counterpartId, kd.c_source AS sourceId,
                           tx.c_title_chn AS sourceTitle, kd.c_pages AS pages, kd.c_notes AS notes,
                           'KIN_DATA' AS tableName
                    FROM KIN_DATA kd
                    LEFT JOIN KINSHIP_CODES kc ON kc.c_kincode=kd.c_kin_code
                    LEFT JOIN BIOG_MAIN other ON other.c_personid=kd.c_kin_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=kd.c_source
                    WHERE kd.c_personid IN ({placeholders})
                    ORDER BY kd.c_personid
                """,
            }
            records = {name: self._rows(db, sql, params) for name, sql in query_specs.items()}

        people: list[dict[str, Any]] = []
        all_facts: list[dict[str, Any]] = []
        for person_id in person_ids:
            raw_person = people_by_id[person_id]
            person = {key: self._clean(value) for key, value in raw_person.items()}
            person["id"] = int(person["id"])
            person_facts: list[dict[str, Any]] = []
            life_parts = [
                f"生年 {person.get('birth')}" if person.get("birth") else None,
                f"卒年 {person.get('death')}" if person.get("death") else None,
                f"籍贯/索引地 {person.get('origin')}" if person.get("origin") else None,
                f"时代 {person.get('dynasty')}" if person.get("dynasty") else None,
                f"活动下限 {person.get('activeFrom')}" if person.get("activeFrom") else None,
                f"活动上限 {person.get('activeTo')}" if person.get("activeTo") else None,
            ]
            basic_row = {
                "sourceId": person.get("sourceId"), "sourceTitle": person.get("sourceTitle"),
                "pages": person.get("pages"), "notes": person.get("notes"), "tableName": "BIOG_MAIN",
            }
            person_facts.append(self._fact(person, "basic", 0, "；".join(item for item in life_parts if item) or "历代人物资料库仅收录姓名", basic_row))
            for category, rows in records.items():
                own = [row for row in rows if int(row["personId"]) == person_id]
                for index, row in enumerate(own):
                    label = self._clean(row.get("label"))
                    if category == "addresses":
                        statement = f"{row.get('kind') or '地点关联'}：{label or '未详'}"
                    elif category == "offices":
                        statement = f"任官：{label or '未详'}" + (f"（{row.get('place')}）" if row.get("place") else "")
                    elif category == "events":
                        statement = f"事件：{label or '未详'}" + (f"（{row.get('place')}）" if row.get("place") else "")
                    elif category == "entries":
                        statement = f"入仕：{label or '未详'}" + (f"，{row.get('detail')}" if row.get("detail") else "")
                    elif category == "statuses":
                        statement = f"身份：{label or '未详'}" + (f"，{row.get('detail')}" if row.get("detail") else "")
                    elif category == "texts":
                        statement = f"著述关系：{row.get('role') or '参与'}《{label or '未详'}》"
                    elif category == "sources":
                        statement = f"传记来源：{label or '未详'}"
                    else:
                        statement = f"{row.get('relation') or '关系'}：{row.get('counterpart') or '未详'}（ID {row.get('counterpartId')}）"
                    person_facts.append(self._fact(person, category, index, statement, row))
            counts: dict[str, int] = {}
            for fact in person_facts:
                counts[fact["category"]] = counts.get(fact["category"], 0) + 1
            people.append({
                "id": person_id,
                "name": person["name"],
                "birth": person.get("birth"),
                "death": person.get("death"),
                "dynasty": person.get("dynasty"),
                "origin": person.get("origin"),
                "recordCounts": counts,
                "recordTotal": len(person_facts),
            })
            all_facts.extend(person_facts)
        return {"people": people, "facts": all_facts, "recordTotal": len(all_facts)}

    @staticmethod
    def _selected_facts(facts: list[dict[str, Any]], person_ids: list[int]) -> tuple[list[dict[str, Any]], int]:
        category_order = ("basic", "associations", "kinships", "events", "offices", "entries", "statuses", "addresses", "sources", "texts")
        per_person_caps = {"basic": 2, "events": 18, "entries": 10, "statuses": 14, "addresses": 14, "sources": 16, "associations": 30, "kinships": 24, "offices": 24, "texts": 16}
        groups: dict[tuple[str, int], list[dict[str, Any]]] = {}
        selected_people = set(person_ids)
        for fact in facts:
            groups.setdefault((fact["category"], int(fact["personId"])), []).append(fact)
        for group in groups.values():
            group.sort(key=lambda item: (0 if item.get("counterpartId") in selected_people else 1, item["id"]))
        ordered: list[dict[str, Any]] = []
        for offset in range(max(per_person_caps.values())):
            for category in category_order:
                if offset >= per_person_caps[category]:
                    continue
                for person_id in person_ids:
                    group = groups.get((category, person_id), [])
                    if offset < len(group):
                        ordered.append(group[offset])
        selected: list[dict[str, Any]] = []
        size = 0
        for fact in ordered:
            compact = {key: value for key, value in fact.items() if value is not None and key != "counterpartId"}
            encoded = json.dumps(compact, ensure_ascii=False, separators=(",", ":"))
            if selected and size + len(encoded) > MAX_AI_FACT_CHARS:
                continue
            selected.append(compact)
            size += len(encoded)
        return selected, len(facts) - len(selected)

    @staticmethod
    def _is_documented_real_scene(fact: dict[str, Any]) -> bool:
        """Return true only for a sourced, multi-turn confrontation with an on-scene reaction.

        A lone 諫/曰 character or a quoted book title is not dialogue.  This deliberately
        requires two attributed speech turns plus an immediate human response so that
        records such as “轍以疏諫” and “《欒城集》卷十二：……” cannot become mandatory
        scene evidence.
        """
        if fact.get("category") != "associations" or int(fact.get("counterpartId") or 0) <= 0:
            return False
        notes = re.sub(r"\s+", "", str(fact.get("notes") or ""))
        if len(notes) < 18:
            return False
        speech_turns = re.findall(
            r"(?:曰|云|問|问|答|責|责|斥|詰|诘|謂|谓)\s*[：:]?\s*[“「『]",
            notes,
        )
        if len(speech_turns) < 2:
            return False
        has_reaction = bool(re.search(
            r"默然|無言|无言|不答|大怒|震怒|泣|流涕|拜謝|拜谢|退避|遂退|遂去|竟去|罷|罢|黜|謫|谪",
            notes,
        ))
        has_conflict = bool(re.search(
            r"責|责|斥|詰|诘|問|问|駁|驳|諫|谏|劾|忤|譴|谴|爭|争|拒|不從|不从",
            notes,
        ))
        return has_reaction and has_conflict

    @classmethod
    def _preferred_real_scene_facts(cls, facts: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [fact for fact in facts if cls._is_documented_real_scene(fact)][:12]

    @staticmethod
    def _story_research_context(research: dict[str, Any]) -> dict[str, Any]:
        """Keep factual boundaries but exclude a short report's speculative story framing."""
        report = research.get("report", {})
        return {
            "lockedFacts": report.get("lockedFacts", []),
            "inferences": report.get("inferences", []),
            "blanks": report.get("blanks", []),
        }

    @classmethod
    def _story_source_facts(cls, facts: list[dict[str, Any]], person_ids: list[int]) -> tuple[list[dict[str, Any]], int]:
        """Choose a richer, event-first source pack for story planning.

        Research summaries deliberately stay short. A novel outline needs the strongest
        documented actions and consequences, not merely the first relationship rows.
        """
        selected_people = set(person_ids)
        category_weight = {
            "events": 150,
            "associations": 125,
            "entries": 105,
            "offices": 100,
            "statuses": 90,
            "texts": 80,
            "kinships": 65,
            "addresses": 55,
            "basic": 50,
            "sources": 20,
        }
        per_group_caps = {
            "events": 10,
            "associations": 12,
            "entries": 6,
            "offices": 10,
            "statuses": 6,
            "texts": 8,
            "kinships": 8,
            "addresses": 5,
            "basic": 2,
            "sources": 4,
        }

        def score(fact: dict[str, Any]) -> tuple[int, str]:
            value = category_weight.get(str(fact.get("category")), 0)
            notes = str(fact.get("notes") or "").strip()
            year = fact.get("year") or fact.get("firstYear")
            counterpart = fact.get("counterpartId")
            if notes:
                value += 55
                if cls._is_documented_real_scene(fact):
                    value += 120
                if re.search(r"遂|竟|乃|默然|歸|归|罷|罢|謫|谪|死|去", notes):
                    value += 55
            if isinstance(year, int) and year > 0:
                value += 28
            if counterpart in selected_people:
                value += 90
            if fact.get("source") and fact.get("source") != "历代人物资料库未注明来源":
                value += 12
            if counterpart == fact.get("personId"):
                value -= 120
            return value, str(fact.get("id") or "")

        ordered = sorted(facts, key=score, reverse=True)
        chosen: list[dict[str, Any]] = []
        counts: dict[tuple[int, str], int] = {}
        seen: set[tuple[int, str, str]] = set()
        size = 0

        # Every historical person keeps one basic identity row before event ranking.
        identities = [
            fact for fact in facts
            if fact.get("category") == "basic" and int(fact.get("personId") or 0) in selected_people
        ]
        for fact in [*identities, *ordered]:
            person_id = int(fact.get("personId") or 0)
            category = str(fact.get("category") or "")
            key = (person_id, category, str(fact.get("statement") or ""))
            if key in seen:
                continue
            group = (person_id, category)
            if counts.get(group, 0) >= per_group_caps.get(category, 4):
                continue
            compact = {key: value for key, value in fact.items() if value is not None}
            encoded = json.dumps(compact, ensure_ascii=False, separators=(",", ":"))
            if chosen and size + len(encoded) > MAX_STORY_FACT_CHARS:
                continue
            chosen.append(compact)
            seen.add(key)
            counts[group] = counts.get(group, 0) + 1
            size += len(encoded)
        return chosen, len(facts) - len(chosen)

    @classmethod
    def _story_context_person_ids(cls, facts: list[dict[str, Any]], primary_ids: list[int]) -> list[int]:
        """Expand only people attached to records that already contain a dramatic scene."""
        primary = set(primary_ids)
        candidates: list[tuple[int, int]] = []
        for fact in facts:
            counterpart = int(fact.get("counterpartId") or 0)
            notes = str(fact.get("notes") or "")
            if counterpart <= 0 or counterpart in primary or fact.get("category") != "associations":
                continue
            if not cls._is_documented_real_scene(fact):
                continue
            score = 100
            if re.search(r"默然|遂|竟|乃|歸|归|罷|罢|謫|谪|死|去", notes):
                score += 60
            score += min(len(notes), 500) // 10
            candidates.append((score, counterpart))
        output: list[int] = []
        for _, person_id in sorted(candidates, reverse=True):
            if person_id not in output:
                output.append(person_id)
            if len(output) >= 3:
                break
        return output

    @staticmethod
    def _normalise_research(raw: dict[str, Any], evidence: dict[str, dict[str, Any]]) -> dict[str, Any]:
        def items(name: str, require_evidence: bool) -> list[dict[str, Any]]:
            output: list[dict[str, Any]] = []
            source = raw.get(name, [])
            if not isinstance(source, list):
                return output
            for item in source[:18]:
                if not isinstance(item, dict) or not str(item.get("claim") or item.get("question") or "").strip():
                    continue
                ids = [str(value) for value in item.get("evidenceIds", []) if str(value) in evidence]
                if require_evidence and not ids:
                    continue
                cleaned = {key: value for key, value in item.items() if key in {"claim", "question", "people", "whyLocked", "reasoning", "knownBoundary", "mustNotContradict", "fictionOpening", "dramaticUse"}}
                cleaned["evidenceIds"] = ids
                output.append(cleaned)
            return output
        outline = raw.get("outline") if isinstance(raw.get("outline"), dict) else {}
        beats = outline.get("beats") if isinstance(outline.get("beats"), list) else []
        return {
            "title": str(raw.get("title") or "一组关系背后的史实与空白")[:120],
            "thesis": str(raw.get("thesis") or "从结构化史料出发，先确定不可改写的边界，再寻找可供叙事进入的空白。")[:800],
            "lockedFacts": items("lockedFacts", True),
            "inferences": items("inferences", False),
            "blanks": items("blanks", False),
            "conflicts": items("conflicts", False),
            "outline": {
                "workingTitle": str(outline.get("workingTitle") or "未定名")[:100],
                "pointOfView": str(outline.get("pointOfView") or "第三人称限知")[:160],
                "hook": str(outline.get("hook") or "从一件制度缝隙里的小事切入。")[:500],
                "beats": [str(item)[:500] for item in beats[:8]],
                "ending": str(outline.get("ending") or "以人物命运反照时代结构。")[:500],
            },
        }

    def research(self, request: dict[str, Any]) -> dict[str, Any]:
        raw_ids = request.get("personIds")
        if not isinstance(raw_ids, list) or not 3 <= len(raw_ids) <= 4:
            raise MotifQueryError("人物编号须包含三位或四位历史人物")
        try:
            person_ids = [int(item) for item in raw_ids]
        except (TypeError, ValueError) as exc:
            raise MotifQueryError("人物编号必须是整数") from exc
        if len(set(person_ids)) != len(person_ids) or any(item <= 0 for item in person_ids):
            raise MotifQueryError("人物编号必须互不相同且为正整数")
        config = self.config()
        if not config:
            raise AIUnavailable("没有找到已登录的本机考据模型")
        dossier = self.build_dossier(person_ids)
        selected, omitted = self._selected_facts(dossier["facts"], person_ids)
        motif_edges = request.get("edges") if isinstance(request.get("edges"), list) else []
        cache_input = json.dumps({"version": 5, "ids": person_ids, "edges": motif_edges, "provider": config.provider, "model": config.model, "db": str(self.motif.db_path)}, ensure_ascii=False, sort_keys=True)
        research_id = hashlib.sha256(cache_input.encode("utf-8")).hexdigest()[:20]
        cache_path = CACHE_DIR / f"research-{research_id}.json"
        if cache_path.exists():
            try:
                cached = json.loads(cache_path.read_text(encoding="utf-8"))
                cached["ai"] = config.public
                cached["cached"] = True
                return cached
            except (OSError, json.JSONDecodeError):
                pass
        evidence = {item["id"]: item for item in selected}
        system = """你是严谨的中国历史资料研究员兼小说策划。你只能依据用户提供的历代人物资料库结构化记录，不得用常识补写史实，不得把推断冒充史料。每条‘史料明确’必须引用给定的事实编号；无引用的内容只能进入推断或资料空白。资料未注明来源或缺页码时必须如实指出。只保留最重要内容：4 条硬史实、2 条推断、4 个空白、最多 1 条冲突、6 个情节节点；每个字符串字段不超过 80 个汉字。输出必须符合指定的结构约束；所有字段都要出现，不适用的字符串填空串、数组填空数组，不要使用排版标记。"""
        schema = {
            "title": "研究标题",
            "thesis": "这组人物最值得写的历史张力",
            "lockedFacts": [{"claim": "不可违背的史实", "people": ["人物"], "whyLocked": "为何写死", "dramaticUse": "可如何入戏", "evidenceIds": ["fact id"]}],
            "inferences": [{"claim": "可推断但未写死", "people": ["人物"], "reasoning": "推断链", "evidenceIds": ["fact id"]}],
            "blanks": [{"question": "史料没有回答的问题", "people": ["人物"], "knownBoundary": "已知边界", "mustNotContradict": "创作禁区", "fictionOpening": "适合虚构的小切口", "evidenceIds": ["fact id"]}],
            "conflicts": [{"claim": "来源缺失或信息冲突", "reasoning": "为何不确定", "evidenceIds": ["fact id"]}],
            "outline": {"workingTitle": "暂定题", "pointOfView": "叙事视角", "hook": "以小见大的开场", "beats": ["六到八个情节节点"], "ending": "结尾余味"},
        }
        user = json.dumps(
            {
                "task": "把人物记录分成史实写死、可推断、资料空白和冲突，并为考据派历史悬疑小说做大纲。人物关系查询中的近似边不是史实，必须以 evidence 的真实关系为准。",
                "motifEdges": motif_edges,
                "coverage": {"databaseRecordsRead": dossier["recordTotal"], "recordsPassedToModel": len(selected), "omittedForContext": omitted},
                "people": dossier["people"],
                "facts": selected,
                "requiredSchema": schema,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        content = AIClient(config).complete(
            system,
            user,
            json_mode=True,
            max_tokens=1400 if config.is_ollama else 4600,
            temperature=0.2,
            timeout=360,
        )
        try:
            parsed = json.loads(_strip_json_fence(content))
        except json.JSONDecodeError as exc:
            raise AIResponseError("考据模型没有返回可校验的结构化数据") from exc
        if not isinstance(parsed, dict):
            raise AIResponseError("考据模型返回格式不正确")
        report = self._normalise_research(parsed, evidence)
        used_ids = {
            fact_id
            for section in (report["lockedFacts"], report["inferences"], report["blanks"], report["conflicts"])
            for item in section
            for fact_id in item.get("evidenceIds", [])
        }
        payload = {
            "researchId": research_id,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "ai": config.public,
            "cached": False,
            "coverage": {
                "databaseRecordsRead": dossier["recordTotal"],
                "recordsPassedToModel": len(selected),
                "omittedForContext": omitted,
                "people": dossier["people"],
            },
            "motifEdges": motif_edges,
            "report": report,
            "evidence": {fact_id: evidence[fact_id] for fact_id in used_ids},
        }
        cache_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        return payload

    @staticmethod
    def _normalise_story_outline(
        raw: dict[str, Any],
        evidence: dict[str, Any],
        historical_people: list[str] | None = None,
        expected_relationship_count: int = 0,
    ) -> dict[str, Any]:
        def field(name: str, limit: int) -> str:
            return re.sub(r"\s+", " ", str(raw.get(name) or "")).strip()[:limit]

        required = {
            "title": field("title", 80),
            "protagonist": field("protagonist", 80),
            "pointOfView": field("pointOfView", 100),
            "historicalCore": field("historicalCore", 300),
            "documentedOutcome": field("documentedOutcome", 220),
            "fictionPremise": field("fictionPremise", 260),
            "dramaticPromise": field("dramaticPromise", 220),
            "relationshipCore": field("relationshipCore", 260),
            "emotionalDebt": field("emotionalDebt", 260),
            "relationshipTurn": field("relationshipTurn", 260),
            "readerPromise": field("readerPromise", 240),
            "openingHook": field("openingHook", 320),
            "informationGap": field("informationGap", 260),
            "payoff": field("payoff", 260),
            "humanCounterforce": field("humanCounterforce", 240),
            "ordinaryLifeHook": field("ordinaryLifeHook", 240),
            "openingCollision": field("openingCollision", 240),
            "midpointCost": field("midpointCost", 240),
            "irreversibleChoice": field("irreversibleChoice", 240),
            "emotionalAftertaste": field("emotionalAftertaste", 220),
            "oneSentenceStory": field("oneSentenceStory", 240),
            "desire": field("desire", 180),
            "obstacle": field("obstacle", 220),
            "centralQuestion": field("centralQuestion", 180),
            "anchorObject": field("anchorObject", 100),
            "recurringImage": field("recurringImage", 180),
            "historicalPressure": field("historicalPressure", 220),
            "turn": field("turn", 240),
            "endingImage": field("endingImage", 180),
        }
        missing = [
            name
            for name in (
                "title",
                "protagonist",
                "historicalCore",
                "documentedOutcome",
                "fictionPremise",
                "dramaticPromise",
                "relationshipCore",
                "emotionalDebt",
                "relationshipTurn",
                "readerPromise",
                "openingHook",
                "informationGap",
                "payoff",
                "humanCounterforce",
                "ordinaryLifeHook",
                "openingCollision",
                "midpointCost",
                "irreversibleChoice",
                "emotionalAftertaste",
                "desire",
                "obstacle",
                "centralQuestion",
                "anchorObject",
                "turn",
                "endingImage",
            )
            if not required[name]
        ]
        if missing:
            raise AIResponseError("故事大纲缺少关键叙事要素")
        if historical_people and not any(
            required["protagonist"] == name
            or required["protagonist"] in name
            or name in required["protagonist"]
            for name in historical_people
        ):
            raise AIResponseError("故事大纲没有以本次真实历史人物为主角")

        cast_functions: list[dict[str, str]] = []
        raw_cast = raw.get("castFunctions") if isinstance(raw.get("castFunctions"), list) else []
        for item in raw_cast[:4]:
            if not isinstance(item, dict):
                continue
            person = re.sub(r"\s+", " ", str(item.get("person") or "")).strip()[:80]
            if not person:
                continue
            cast_functions.append({
                "person": person,
                "wantsFromOthers": re.sub(r"\s+", " ", str(item.get("wantsFromOthers") or "")).strip()[:220],
                "activeChoice": re.sub(r"\s+", " ", str(item.get("activeChoice") or "")).strip()[:240],
                "relationshipCost": re.sub(r"\s+", " ", str(item.get("relationshipCost") or "")).strip()[:220],
            })
        if historical_people:
            absent = [
                name for name in historical_people
                if not any(name == item["person"] or name in item["person"] or item["person"] in name for item in cast_functions)
            ]
            if absent:
                raise AIResponseError("故事大纲没有让全部入选人物主动参与关系变化：" + "、".join(absent))
        if any(not item["activeChoice"] or not item["relationshipCost"] for item in cast_functions):
            raise AIResponseError("故事大纲仍把部分入选人物当作背景姓名")

        relationship_threads: list[dict[str, str]] = []
        raw_threads = raw.get("relationshipThreads") if isinstance(raw.get("relationshipThreads"), list) else []
        for item in raw_threads[:6]:
            if not isinstance(item, dict):
                continue
            from_person = re.sub(r"\s+", " ", str(item.get("fromPerson") or "")).strip()[:80]
            to_person = re.sub(r"\s+", " ", str(item.get("toPerson") or "")).strip()[:80]
            if not from_person or not to_person:
                continue
            relationship_threads.append({
                "fromPerson": from_person,
                "toPerson": to_person,
                "factualRelation": re.sub(r"\s+", " ", str(item.get("factualRelation") or "")).strip()[:160],
                "emotionalTension": re.sub(r"\s+", " ", str(item.get("emotionalTension") or "")).strip()[:240],
                "storyEffect": re.sub(r"\s+", " ", str(item.get("storyEffect") or "")).strip()[:240],
            })
        if expected_relationship_count and len(relationship_threads) < expected_relationship_count:
            raise AIResponseError("故事大纲没有覆盖用户画出的每一条人物关系")
        if any(not item["factualRelation"] or not item["storyEffect"] for item in relationship_threads):
            raise AIResponseError("故事大纲仍有关系只停留在称谓，没有进入情节")

        reveal_ladder: list[dict[str, str]] = []
        raw_reveals = raw.get("revealLadder") if isinstance(raw.get("revealLadder"), list) else []
        for item in raw_reveals[:6]:
            if not isinstance(item, dict):
                continue
            reveal = re.sub(r"\s+", " ", str(item.get("reveal") or "")).strip()[:240]
            if not reveal:
                continue
            reveal_ladder.append({
                "reveal": reveal,
                "previousBelief": re.sub(r"\s+", " ", str(item.get("previousBelief") or "")).strip()[:220],
                "newUnderstanding": re.sub(r"\s+", " ", str(item.get("newUnderstanding") or "")).strip()[:240],
                "relationshipChange": re.sub(r"\s+", " ", str(item.get("relationshipChange") or "")).strip()[:240],
            })
        if len(reveal_ladder) < 4 or any(not item["relationshipChange"] for item in reveal_ladder):
            raise AIResponseError("故事大纲没有形成连续的信息揭示与关系变化")
        core_ids = [str(value) for value in raw.get("coreEvidenceIds", []) if str(value) in evidence]
        if len(set(core_ids)) < 2:
            raise AIResponseError("故事大纲没有用至少两条真实记录锁定历史事件核心")
        scenes: list[dict[str, Any]] = []
        source_scenes = raw.get("scenes") if isinstance(raw.get("scenes"), list) else []
        for index, scene in enumerate(source_scenes[:7]):
            if not isinstance(scene, dict):
                continue
            action = re.sub(r"\s+", " ", str(scene.get("visibleAction") or "")).strip()[:320]
            if not action:
                continue
            ids = [str(value) for value in scene.get("evidenceIds", []) if str(value) in evidence]
            scenes.append(
                {
                    "number": index + 1,
                    "timeAndPlace": re.sub(r"\s+", " ", str(scene.get("timeAndPlace") or "")).strip()[:160],
                    "visibleAction": action,
                    "innerChange": re.sub(r"\s+", " ", str(scene.get("innerChange") or "")).strip()[:220],
                    "evidenceIds": ids,
                    "fictionSpace": re.sub(r"\s+", " ", str(scene.get("fictionSpace") or "")).strip()[:260],
                }
            )
        if len(scenes) < 5:
            raise AIResponseError("故事大纲没有形成足以展开全部人物关系的五个场景")
        meta_terms = (
            "现代",
            "数据库",
            "查档",
            "研究者",
            "同业者",
            "证据编号",
            "资料库",
            "关系文书",
            "关系项",
            "关系记录",
            "记录冲突",
        )
        meta_text = "\n".join(
            [required["protagonist"], required["historicalCore"], required["oneSentenceStory"]]
            + [f"{scene['timeAndPlace']} {scene['visibleAction']}" for scene in scenes]
        )
        if any(term in meta_text for term in meta_terms):
            raise AIResponseError("故事大纲把现代考据过程写进了历史小说")
        forbidden = raw.get("forbiddenClaims") if isinstance(raw.get("forbiddenClaims"), list) else []
        required["coreEvidenceIds"] = list(dict.fromkeys(core_ids))
        required["castFunctions"] = cast_functions
        required["relationshipThreads"] = relationship_threads
        required["revealLadder"] = reveal_ladder
        required["scenes"] = scenes
        required["forbiddenClaims"] = [re.sub(r"\s+", " ", str(item)).strip()[:220] for item in forbidden[:10] if str(item).strip()]
        return required

    @staticmethod
    def _coalesce_story_paragraphs(story: str) -> str:
        """Repair sentence-per-paragraph model output without rewriting its facts or plot."""
        story = _clean_generated_text(story)
        boundary_pattern = re.compile(r"《?史[实實][与與][虚虛][构構][边邊]界》?")
        boundary_match = boundary_pattern.search(story)
        body = story[:boundary_match.start()].rstrip() if boundary_match else story
        boundary = story[boundary_match.end():].strip() if boundary_match else ""
        raw_paragraphs = [item.strip() for item in re.split(r"\n{2,}", body) if item.strip()]
        if not raw_paragraphs:
            return story
        body_length = len(re.sub(r"\s+", "", body))
        if len(raw_paragraphs) <= 90 and body_length // len(raw_paragraphs) >= 38:
            return story

        title = ""
        first = re.sub(r"^#{1,6}\s*", "", raw_paragraphs[0]).strip()
        if len(first) <= 36 and not re.search(r"[。！？；：]", first):
            title = first
            raw_paragraphs = raw_paragraphs[1:]

        paragraphs = [re.sub(r"\s*\n\s*", "", item).strip() for item in raw_paragraphs if item.strip()]
        woven: list[str] = []
        current = ""
        for paragraph in paragraphs:
            compact_length = len(re.sub(r"\s+", "", current))
            paragraph_length = len(re.sub(r"\s+", "", paragraph))
            if not current:
                current = paragraph
                continue
            if compact_length < 78 or paragraph_length < 28:
                current += paragraph
                continue
            woven.append(current)
            current = paragraph
        if current:
            woven.append(current)
        if len(woven) >= 2 and len(re.sub(r"\s+", "", woven[-1])) < 38:
            woven[-2] += woven.pop()

        sections = ([title] if title else []) + woven
        repaired = "\n\n".join(sections).strip()
        if boundary_match:
            repaired = f"{repaired}\n\n《史实与虚构边界》\n{boundary}"
        return repaired

    @staticmethod
    def _story_quality_issues(story: str) -> list[str]:
        issues: list[str] = []
        if not 3_200 <= len(story) <= 10_500:
            issues.append(f"全文当前为 {len(story)} 字符，疑似没有写完或明显失控")
        if "史实与虚构边界" not in story:
            issues.append("文末缺少《史实与虚构边界》")
        body = story.split("《史实与虚构边界》", 1)[0]
        paragraphs = [item.strip() for item in re.split(r"\n{2,}", body) if item.strip()]
        if not 16 <= len(paragraphs) <= 90:
            issues.append(f"正文当前为 {len(paragraphs)} 个自然段，疑似只是提纲或台词清单")
        average_paragraph = len(re.sub(r"\s+", "", body)) // max(1, len(paragraphs))
        if average_paragraph < 38:
            issues.append("自然段过碎，仍像分镜或对白草稿，不像连续小说")
        dialogue_count = min(body.count("“"), body.count("”"))
        if dialogue_count > 80:
            issues.append(f"现场对白当前为 {dialogue_count} 处，疑似变成纯台词本")
        forbidden_patterns = (
            "人物小传",
            "故事梗概",
            "情节大纲",
            "第一幕",
            "第二幕",
            "第三幕",
            "正文如下",
            "写作说明",
            "纵观其一生",
            "历史告诉我们",
            "时代洪流",
            "关系文书",
            "关系项",
            "关系记录",
            "数据库",
            "证据编号",
            "史料",
            "资料",
            "记载",
            "据载",
            "后人",
            "考据",
            "未见记载",
            "没有留下姓名",
        )
        found = [item for item in forbidden_patterns if item in body]
        if found:
            issues.append("正文仍带有说明或大纲腔：" + "、".join(found))
        return issues

    @staticmethod
    def _ensure_story_boundary(story: str, outline: dict[str, Any]) -> str:
        """Restore the factual boundary without asking a prose editor to rewrite the novel."""
        story = _clean_generated_text(story)
        boundary_pattern = re.compile(r"《?史[实實][与與][虚虛][构構][边邊]界》?")
        match = boundary_pattern.search(story)
        if match:
            body = story[:match.start()].rstrip()
            boundary = story[match.end():].strip()
            repeated = boundary_pattern.search(boundary)
            if repeated:
                boundary = boundary[:repeated.start()].rstrip()
            return f"{body}\n\n《史实与虚构边界》\n{boundary}"
        core = re.sub(r"\s+", " ", str(outline.get("historicalCore") or "")).strip()[:96]
        fiction = re.sub(r"\s+", " ", str(outline.get("fictionPremise") or "")).strip()[:68]
        boundary = f"《史实与虚构边界》\n核心史实：{core}。虚构范围：{fiction}。"
        return f"{story.rstrip()}\n\n{boundary}"

    @staticmethod
    def _story_literary_issues(story: str, outline: dict[str, Any]) -> list[str]:
        body = story.split("《史实与虚构边界》", 1)[0]
        issues: list[str] = []
        explanatory_terms = ("他明白", "他意识到", "意味着", "等于", "解释权", "正当性", "立场", "退路", "这句话", "那句话")
        explanatory_count = sum(body.count(term) for term in explanatory_terms)
        if explanatory_count > 12:
            issues.append("正文替读者解释潜台词过多，应让原话、动作和沉默自行成立")
        if body[:600].count("。") < 3:
            issues.append("开篇容量不足，尚未形成可继续追读的动作、利害与关系裂口")
        return issues

    @classmethod
    def _story_candidate_rank(cls, story: str, outline: dict[str, Any]) -> tuple[int, int, int, int]:
        """Prefer a healthier earlier draft when a later full rewrite damages it."""
        issues = [*cls._story_quality_issues(story), *cls._story_literary_issues(story, outline)]
        body = story.split("《史实与虚构边界》", 1)[0]
        dialogue_count = min(body.count("“"), body.count("”"))
        paragraphs = len([item for item in re.split(r"\n{2,}", body) if item.strip()])
        target_length = 6_400
        length_penalty = abs(len(story) - target_length)
        shape_penalty = abs(dialogue_count - 24) * 16 + abs(paragraphs - 38) * 18
        return len(issues), 1 if dialogue_count == 0 else 0, length_penalty, shape_penalty

    def _generate_story_outline(
        self,
        research_id: str,
        research: dict[str, Any],
        config: AIConfig,
        story_facts: list[dict[str, Any]],
        story_evidence: dict[str, dict[str, Any]],
        source_digest: str,
    ) -> tuple[str, dict[str, Any]]:
        motif_edges = research.get("motifEdges") if isinstance(research.get("motifEdges"), list) else []
        expected_relationship_count = min(len(motif_edges), 6)
        historical_names = [
            str(person.get("name") or "")
            for person in research.get("coverage", {}).get("people", [])
            if str(person.get("name") or "")
        ]
        outline_key = hashlib.sha256(
            f"{research_id}:{source_digest}:{config.provider}:{config.model}:outline-v14-reader-retention".encode()
        ).hexdigest()[:20]
        outline_path = CACHE_DIR / f"outline-{outline_key}.json"
        if outline_path.exists():
            try:
                cached = json.loads(outline_path.read_text(encoding="utf-8"))
                return outline_key, self._normalise_story_outline(
                    cached,
                    story_evidence,
                    historical_names,
                    expected_relationship_count,
                )
            except (OSError, json.JSONDecodeError, AIResponseError):
                pass
        system = """你是历史微型小说的首席大纲编剧。这一轮只设计骨架，绝不写正文。这个产品的入口是人物关系，所以故事也必须由人物关系发动，不能搜的是三四个人，最后却另挑一个人的履历单独写。

先看 searchedMotifEdges 与 selectedGroupRelationshipFacts：精确关系可以作为史实，近似关系只能采用 actual 与 evidence 中真正记录的关系，绝不能把 requested 当成史实。选一个最有张力的关系做 relationshipCore，明确写出双方各自想从对方那里得到什么、害怕失去什么，以及同一段关系中并存的亲近与压力。师生不是称谓，而可能同时含有提携、期待、亏欠与背离；亲属不是族谱，而可能同时含有保护、控制、体面与牺牲；同僚或政敌不是标签，而是两个人的选择会让对方付出代价。这里的情感可以在资料空白中合理虚构，但不得伪称史料已经记录某人的爱憎。

用户画出的每一条关系都必须进入 relationshipThreads，并具体改变一场戏；不得漏掉任何一条边。每一位入选人物都必须进入 castFunctions，各自想从其他人那里得到东西，各自主动做一次会改变关系的选择，也各自为此付出关系代价。三人模式三人全都行动，四人模式四人全都行动；任何一人只被介绍、被回忆、递消息或报名字，大纲都不合格。每一场都必须让至少一条关系发生变化：靠近、试探、欠下、遮掩、误解、保护、利用、背离、和解或彻底失去其一。第三人或第四人的行动必须改变其他人下一步能做什么，而不是充当围观者。

先从“人物真实记录包”里寻找已经发生过的行动与后果。选材必须严格按以下优先级：第一，本次入选人物之间已有行动、冲突、选择或后果的真实记录；第二，有两个真实人物当面冲突、原话、反应和即时后果的记录；第三，有明确行动、阻力与不可逆结果的真实事件；第四，只有前三类都不存在时，才用一名虚构合成人物具体化资料已经明确的群体处境。不得为了凑齐所有人牺牲故事性，但 selectedGroupRelationshipFacts 中若有可叙事的行动记录，不能抛开它另写一个与关系搜索毫无关联的人。人物资料库中的字段矛盾、关系代码、索引归属和来源缺页不是历史人物亲历的事件，绝不能拿来当故事核心，也不能被改造成古代人查验关系、递交名帖或办理虚构手续的情节。

主角必须是“本次真实历史人物”之一；所有主要场景必须发生在其生活时代。所有入选人物都必须出场并主动改变至少一个人；资料只证明关系而没有保存具体交往过程时，可以在明确的私人空白中设计一次合理的交锋，但必须守住已知关系与历史结果。输入中的 preferredRealSceneFacts 是系统已从相关人物档案中展开出的真人对峙，若非与硬史实冲突，历史核心与 coreEvidenceIds 必须锚定其中至少一条，不能退回只有递奏、删稿、收拾物件的弱事件。历史核心必须写清“谁做了什么、被谁阻止或推动、资料明确留下了什么后果”，并引用至少两条有效记录。

历史核心本身必须含有人与人的压力，不得把“如何把百姓苦难变成一项建议”“如何取得证据”“是否具名”“递不递材料”当作中心戏。已有真实对手与真实原话时，禁止再强塞合成人物；只有确需具体化群体处境时，才可以加入一名明确标注为虚构合成的普通百姓、承役者、家人或随从。这个人必须有自己的即时欲望、损失和选择，不能只负责送消息、拒签、藏契、阻止主角取证或衬托主角。群体性事实可以由合成人物具体化，但不得冒充真实姓名与真实个案。虚构可以是沉默、犹豫、未被记录的私人对话或日常动作；不能虚构制度、官署流程、政策内容、新的公开事件或真实人物的新关系。古意来自句子的分寸、人物不肯说尽的话和结尾余波，不靠雨、墨、纸等万能意象机械营造。不得模仿、复刻或提及任何具体作家。

故事必须回答一组互相咬合的问题：时代的什么具体力量先进入主角的家计、身体、名声、官位或亲密关系，逼他成为此刻这个人；他最后又用哪个看得见、不可撤回的选择，让另一个人的命运、一个地方的秩序或一股历史走向发生资料能够支持的改变。若资料只支持很小的改变，就老实写小，不得虚称“改变时代”。宿命感不靠角色感叹命运，而靠结构：开头出现的一个动作、地点或意象，必须在结尾再次出现并改变意义；读者知道真实结局正在逼近，人物却只能在当下作选择。禁止把“时代、命运、宿命、历史洪流”当口号反复写进大纲。

先设计读者体验，再排五至七场因果链。openingHook 要在三至五句的容量内同时给出：一个反常动作、一处关系裂口、具体利害和一个非知道答案不可的问题；不从背景、朝代介绍或人物小传开始。readerPromise 必须明确承诺最后会揭开什么关系真相或看到哪项抉择结果。informationGap 只保留一个核心问题，不能用作者故意不说常识制造假悬念。

revealLadder 安排四至六次有效揭示：每次都要给新事实、新行动、新代价或新立场，改变读者对前文的理解，并立刻改变至少一条人物关系。不能连续三段只是气氛或内心反刍，也不能为了“反转”突然增加资料没有的身份与事件。高潮先定：从 irreversibleChoice 与 documentedOutcome 倒推前文，在前两场埋下两处读者当时看得懂、结尾会重新理解的线索。payoff 必须完整偿还 openingHook、informationGap 和 readerPromise；结尾完成故事闭环，不拿“欲知后事”冒充完成度。

五至七场必须形成严格因果链：第一场立刻有人做出会妨碍另一个人的动作；每一场都是上一场选择造成的；中段让人物实际失去东西；后段作出不可撤回的选择；结尾抵达历史写死的真实后果。每场都要同时写出“谁做了什么”“另一个人怎样回应”“局面因此改变了什么”，不能用站着、看着、想着代替推进。资料没有明确某份纸、奏疏、器物就在现场时，anchorObject 写“无”，visibleAction 也不得凭空让人物按住、递交、焚毁或带走它。输出指定结构化对象，不要正文，不要排版标记。"""
        schema = {
            "title": "短而有余味的题目",
            "protagonist": "唯一的主要视角人物",
            "pointOfView": "第三人称限知或第一人称旁观者",
            "historicalCore": "有史料支撑的真实行动、冲突与后果；不是数据字段",
            "coreEvidenceIds": ["至少两条支撑历史核心的记录编号"],
            "documentedOutcome": "资料明确写死的结果，正文必须抵达这里",
            "fictionPremise": "只在空白处虚构的一个私人时刻，不得虚构制度或公开事件",
            "dramaticPromise": "为什么读者会一直读到人物作出选择",
            "relationshipCore": "本组三人或四人的完整关系网怎样共同发动故事；缺一人都不能成立",
            "emotionalDebt": "关系里可被行动表现的亏欠、依赖、敬意、羞耻或恐惧；推想须落在资料空白",
            "relationshipTurn": "哪个可见选择让两人的信任、依赖或判断发生不可逆变化",
            "castFunctions": [{
                "person": "每一位入选人物都必须各有一项",
                "wantsFromOthers": "他具体想从其他入选人物那里得到或守住什么",
                "activeChoice": "他在故事里主动做出的可见选择，不能只是被提到",
                "relationshipCost": "这个选择让他与其他人的关系付出什么代价",
            }],
            "relationshipThreads": [{
                "fromPerson": "关系起点人物",
                "toPerson": "关系终点人物",
                "factualRelation": "searchedMotifEdges 中 evidence/actual 支持的真实关系",
                "emotionalTension": "这条关系中双方同时存在的需要与压力",
                "storyEffect": "这条关系具体改变哪一场的行动或选择",
            }],
            "readerPromise": "读者继续读下去最终会得到哪个关系真相、抉择结果或情感偿还",
            "openingHook": "开头三至五句的设计：异常动作、关系裂口、具体利害与核心悬念同时出现",
            "informationGap": "读者此刻迫切想知道、但人物掌握程度不同的一个问题",
            "revealLadder": [{
                "reveal": "本轮新揭示的信息、行动或代价",
                "previousBelief": "揭示前读者和人物以为是什么",
                "newUnderstanding": "揭示后怎样重读前文",
                "relationshipChange": "这项揭示具体改变哪两人或多人关系",
            }],
            "payoff": "结尾如何完整偿还 openingHook、informationGap 与 readerPromise，不靠主题总结",
            "humanCounterforce": "与主角同场、有自己欲望且会迫使主角选择的人；优先为本次入选人物",
            "ordinaryLifeHook": "这段历史如何落到身体、家计、名声或关系中的一个具体损失；已有真人冲突时不得硬塞百姓",
            "openingCollision": "开场第一分钟两个人争夺什么具体东西、机会或解释权",
            "midpointCost": "故事走到一半，主角因自己的选择已经失去什么，不能只是更加困惑",
            "irreversibleChoice": "主角最后做出的不可撤回动作；必须能被看见，不能只是想明白",
            "emotionalAftertaste": "读者读完最后一个动作后应感到的复杂余味，不写主题口号",
            "oneSentenceStory": "谁为了什么，在什么阻力下做了什么选择",
            "desire": "主角此刻具体想得到或守住什么",
            "obstacle": "具体的人、制度或误解",
            "centralQuestion": "读者一直想知道的问题",
            "anchorObject": "资料明确或私人空白允许出现的小物；没有可靠依据就写‘无’，不得硬造纸张文书",
            "recurringImage": "与人物处境呼应的单一自然意象",
            "historicalPressure": "从日常小事压到人物身上的时代结构",
            "turn": "后半段改变前文意义的一次反转，不得新增史实",
            "endingImage": "不总结道理，只以动作或画面收束",
            "scenes": [
                {
                    "timeAndPlace": "本场的时间与地点；不确定时明确写某日或某处",
                    "visibleAction": "这一场人物实际在做什么，不写背景介绍",
                    "innerChange": "这一场结束时人物认识发生什么变化",
                    "evidenceIds": ["支撑本场硬事实的证据编号；纯虚构场可为空"],
                    "fictionSpace": "本场用了哪一处资料空白，不能越过什么边界",
                }
            ],
            "forbiddenClaims": ["绝不能在正文中写成事实的内容"],
        }
        preferred_scene_facts = self._preferred_real_scene_facts(story_facts)
        primary_ids = {
            int(person.get("id") or 0) for person in research.get("coverage", {}).get("people", [])
        }
        selected_group_relationship_facts = [
            fact for fact in story_facts
            if int(fact.get("personId") or 0) in primary_ids
            and int(fact.get("counterpartId") or 0) in primary_ids
            and fact.get("category") in {"associations", "kinships", "events"}
        ][:24]
        research_context = self._story_research_context(research)
        user = json.dumps(
            {
                "task": "从用户搜索的三人或四人完整关系网中建立一个核心悬念、四至六级信息揭示和五至七个因果场景。开头先钩住读者，随后每次揭示都改变至少一条关系，高潮用不可撤回的选择重释前文，结尾偿还开头承诺。每场写清谁向谁做了什么、对方如何回应、关系怎样变化及它怎样逼出下一场。不要列履历，不要用抽象的‘命运转折’充当事件。",
                "hardRule": "故事发生在人物所处时代。资料库冲突、考据过程、关系字段、虚构公文手续不得成为情节。没有记录的政策内容、官署流程、具体日期和人物公开行为不得补造。三人模式三人都必须主动行动，四人模式四人都必须主动行动；用户画出的每条关系都必须改变一场戏。",
                "eligibleHistoricalProtagonists": [
                    {
                        "name": person.get("name"),
                        "dynasty": person.get("dynasty"),
                        "birth": person.get("birth"),
                        "death": person.get("death"),
                    }
                    for person in research.get("coverage", {}).get("people", [])
                ],
                "shortResearchReport": research_context,
                "searchedMotifEdges": motif_edges,
                "storySourceCoverage": {
                    "recordsRead": research.get("coverage", {}).get("databaseRecordsRead", 0),
                    "recordsPassedToOutline": len(story_facts),
                },
                "storySourceFacts": story_facts,
                "selectedGroupRelationshipFacts": selected_group_relationship_facts,
                "preferredRealSceneFacts": preferred_scene_facts,
                "requiredSchema": schema,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        content = AIClient(config).complete(
            system,
            user,
            json_mode=True,
            max_tokens=4600,
            temperature=0.34,
            timeout=CODEX_OUTLINE_TIMEOUT,
            schema_path=STORY_OUTLINE_SCHEMA_PATH,
        )
        try:
            raw = json.loads(_strip_json_fence(content))
        except json.JSONDecodeError as exc:
            raise AIResponseError("本机大纲模型没有返回可校验的结构化数据") from exc
        if not isinstance(raw, dict):
            raise AIResponseError("本机大纲模型返回格式不正确")
        draft_validation_problem = ""
        try:
            draft_outline = self._normalise_story_outline(
                raw,
                story_evidence,
                historical_names,
                expected_relationship_count,
            )
        except AIResponseError as exc:
            # 首轮模型稿本来就要交给总编辑重做。人物或关系覆盖不足是可修订问题，
            # 不能在审校之前把整条创作链终止。
            draft_outline = raw
            draft_validation_problem = str(exc)
        review_system = """你是历史小说的大纲总编辑。请重做而不是夸奖候选大纲。先检查候选稿是否兑现用户搜索的三人或四人关系：relationshipCore 必须解释完整关系网，用户画出的每条边都必须在 relationshipThreads 中采用真实 actual/evidence 并改变至少一场戏；三人模式三个人都要主动选择，四人模式四个人都要主动选择，每个人都要在 castFunctions 中写明所求、行动和关系代价。任何一人只被介绍、被回忆、递消息、围观或报名字，都直接重做。每一场必须改变至少一条人物关系中的信任、亏欠、依赖、判断或距离。所谓情感不是写“他很悲伤”，而是一个人因为敬、怕、欠或不舍，做出会让另一个人付出代价的选择。

先看 selectedGroupRelationshipFacts 是否含有本次入选人物之间可叙事的行动与后果；有就优先。再逐条查看真实记录中是否已有两名真实人物的对峙、原话、反应与后果；只要存在，就应优先选择它，不能为了连接更多入选人物而保留较弱事件。再判断候选稿是否真有一个值得读的选择，而非把政策解释、资料字段、虚构手续、器物来回递交、拒绝具名、阻止取证、主角独白或含糊误会写成六个步骤。删除万能的雨、墨、纸意象，除非它与真实行动不可分。三人或四人都必须在因果链中各有所求、各自行动；只有资料里没有可用真人对手时，才可以设计明确标注为虚构合成的普通人承接群体处境。保留历史事实，允许彻底更换主角、切口、器物与场景。最终仍输出同一结构化大纲，不写评语。

再按付费短篇的读者体验复核：openingHook 必须能在三至五句中兑现反常动作、关系裂口、具体利害和核心问题；readerPromise 必须明确读者读到结尾会得到什么；informationGap 只能有一个主问题，不能靠故意隐瞒常识制造假悬念；revealLadder 的每一级必须加入新事实、新行动、新代价或新立场，既重释前文又改变人物关系；payoff 必须偿还开篇承诺和核心信息差。五至七场要有张有弛，但不能连续两场只讲背景、气氛或内心。任何“反转”若没有在前文留下公平线索，或不改变关系，都删掉重做。

合格标准：openingCollision 是双方立刻争夺的东西，不能以景物和履历开场；主角有明确欲望；其余每位入选人物都有自己的利益与行动；每场因上一场的选择而发生并改变局面；midpointCost 是已经发生的损失；irreversibleChoice 是能被看见的不可撤回动作；historicalPressure 必须具体回答时代如何塑造主角；turn 与 irreversibleChoice 必须回答主角如何反过来改变别人或局面；开头意象要在 endingImage 中变义回返，形成不喊口号的宿命感；结尾抵达资料写死的真实后果；虚构只填私人空白，不能发明制度、政策、公开事件、真实关系或现场并不存在依据的文书道具。绝不以重复解释潜台词来冒充推进。"""
        review_user = json.dumps(
            {
                "task": "把候选大纲审校成一份真正好看的历史微型小说大纲。先逐字修复 candidateValidationProblem 指出的缺项；若历史核心选错，直接从真实记录包另选事件；不要保留候选稿的面子。",
                "candidateOutline": draft_outline,
                "candidateValidationProblem": draft_validation_problem,
                "searchedMotifEdges": motif_edges,
                "storySourceFacts": story_facts,
                "selectedGroupRelationshipFacts": selected_group_relationship_facts,
                "preferredRealSceneFacts": preferred_scene_facts,
                "eligibleHistoricalProtagonists": [person.get("name") for person in research.get("coverage", {}).get("people", [])],
                "requiredSchema": schema,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        reviewed_content = AIClient(config).complete(
            review_system,
            review_user,
            json_mode=True,
            max_tokens=4800,
            temperature=0.28,
            timeout=CODEX_OUTLINE_TIMEOUT,
            schema_path=STORY_OUTLINE_SCHEMA_PATH,
        )
        try:
            reviewed_raw = json.loads(_strip_json_fence(reviewed_content))
        except json.JSONDecodeError as exc:
            raise AIResponseError("本机大纲审校没有返回可校验的结构化数据") from exc
        if not isinstance(reviewed_raw, dict):
            raise AIResponseError("本机大纲审校返回格式不正确")
        try:
            outline = self._normalise_story_outline(
                reviewed_raw,
                story_evidence,
                historical_names,
                expected_relationship_count,
            )
        except AIResponseError as exc:
            validation_problem = str(exc)
            coverage_repair_system = """你是历史小说大纲的定向修订编辑。上一轮大纲已经完成考据和总编审校，但仍有一项明确的结构或覆盖错误。本轮不得另换人物、不得丢弃已有史实，也不得写正文；只修复 validationProblem，并返回符合 requiredSchema 的完整大纲。

硬性要求：selectedPeople 中每个人都必须单独出现在 castFunctions，亲自作出可见的 activeChoice，这项选择必须改变另一位入选人物的处境，并付出 relationshipCost；任何人都不能只是被介绍、被回忆、传话、围观或报名字。searchedMotifEdges 中每条用户关系都必须各有一条 relationshipThreads，采用 actual/evidence 支持的真实关系，并具体改变至少一场戏。五至七场必须让全部人物进入同一条因果链；不能为了补齐姓名而添加人物小传或无关支线。保留候选稿中有依据的历史核心、开篇悬念、递进揭示和真实结果，虚构只填私人空白。只输出完整结构化对象，不写解释。"""
            coverage_repair_user = json.dumps(
                {
                    "task": "按明确缺项定向修订这份大纲。逐人检查全部入选人物的主动选择与关系代价，逐边检查全部搜索关系是否进入情节；修好后输出完整大纲。",
                    "validationProblem": validation_problem,
                    "selectedPeople": historical_names,
                    "searchedMotifEdges": motif_edges,
                    "candidateOutline": reviewed_raw,
                    "storySourceFacts": story_facts,
                    "selectedGroupRelationshipFacts": selected_group_relationship_facts,
                    "preferredRealSceneFacts": preferred_scene_facts,
                    "requiredSchema": schema,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
            repaired_content = AIClient(config).complete(
                coverage_repair_system,
                coverage_repair_user,
                json_mode=True,
                max_tokens=4800,
                temperature=0.16,
                timeout=CODEX_OUTLINE_TIMEOUT,
                schema_path=STORY_OUTLINE_SCHEMA_PATH,
            )
            try:
                coverage_repaired_raw = json.loads(_strip_json_fence(repaired_content))
            except json.JSONDecodeError as repair_exc:
                raise AIResponseError("大纲已自动补写缺失人物与关系，但模型没有返回可校验的结构化数据") from repair_exc
            if not isinstance(coverage_repaired_raw, dict):
                raise AIResponseError("大纲已自动补写缺失人物与关系，但返回格式不正确")
            try:
                outline = self._normalise_story_outline(
                    coverage_repaired_raw,
                    story_evidence,
                    historical_names,
                    expected_relationship_count,
                )
            except AIResponseError as repair_exc:
                raise AIResponseError(
                    f"大纲已按“{validation_problem}”自动修订一次，但仍未通过完整关系校验：{repair_exc}"
                ) from repair_exc
        preferred_ids = {str(fact.get("id") or "") for fact in preferred_scene_facts}
        if preferred_ids and not preferred_ids.intersection(outline.get("coreEvidenceIds", [])):
            repair_system = """你是历史小说大纲修订编辑。候选大纲遗漏了资料中已经明确记录的真人对峙。本轮只做定向修订：从 mandatoryRealSceneFacts 中选择至少一条作为历史核心，并把其编号写入 coreEvidenceIds；再用真实记录包中的另一条记录交叉支撑。保留三人或四人的完整关系网、五至七场因果链、开篇承诺、单一信息差、四至六级有效揭示与结尾偿还；所有入选人物都必须主动行动，所有用户关系都必须影响情节。不得发明对白、地点、文书、程序、人物关系或即时后果。若同一事件有双方镜像记录，应把它们视为一次事件，不要重复成两场。只输出符合 requiredSchema 的完整大纲，不写解释。"""
            repair_user = json.dumps(
                {
                    "task": "保留考据成果，修订候选大纲的选材错误。历史核心必须锚定真人原话、对方回应和当场反应；这段真实对峙是全篇关键场景之一，但不能吞掉三人或四人的完整关系网。其余场景必须由关系选择造成，并按四至六级揭示逐步改变读者理解，最终偿还开篇承诺。",
                    "candidateOutline": outline,
                    "mandatoryRealSceneFacts": preferred_scene_facts,
                    "storySourceFacts": story_facts,
                    "eligibleHistoricalProtagonists": [
                        person.get("name") for person in research.get("coverage", {}).get("people", [])
                    ],
                    "requiredSchema": schema,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
            repaired_content = AIClient(config).complete(
                repair_system,
                repair_user,
                json_mode=True,
                max_tokens=4800,
                temperature=0.18,
                timeout=CODEX_OUTLINE_TIMEOUT,
                schema_path=STORY_OUTLINE_SCHEMA_PATH,
            )
            try:
                repaired_raw = json.loads(_strip_json_fence(repaired_content))
            except json.JSONDecodeError as exc:
                raise AIResponseError("大纲已尝试自动修订，但模型没有返回可校验的结构化数据") from exc
            if not isinstance(repaired_raw, dict):
                raise AIResponseError("大纲已尝试自动修订，但返回格式不正确")
            outline = self._normalise_story_outline(
                repaired_raw,
                story_evidence,
                historical_names,
                expected_relationship_count,
            )
            if not preferred_ids.intersection(outline.get("coreEvidenceIds", [])):
                raise AIResponseError("大纲已自动修订，但仍未采用资料中的真人原话冲突")
        outline_path.write_text(json.dumps(outline, ensure_ascii=False, indent=2), encoding="utf-8")
        return outline_key, outline

    def story(self, request: dict[str, Any]) -> dict[str, Any]:
        research_id = str(request.get("researchId") or "")
        if not re.fullmatch(r"[0-9a-f]{20}", research_id):
            raise MotifQueryError("考据档案编号无效")
        research_path = CACHE_DIR / f"research-{research_id}.json"
        if not research_path.exists():
            raise MotifQueryError("没有找到考据档案，请先完成考据")
        research = json.loads(research_path.read_text(encoding="utf-8"))
        config = self.config()
        if not config:
            raise AIUnavailable("没有找到已登录的本机写作模型")
        person_ids = [int(person["id"]) for person in research.get("coverage", {}).get("people", [])]
        if not person_ids:
            raise AIResponseError("考据档案没有保留人物编号，无法重新读取故事资料")
        primary_dossier = self.build_dossier(person_ids)
        context_person_ids = self._story_context_person_ids(primary_dossier["facts"], person_ids)
        story_person_ids = [*person_ids, *context_person_ids]
        story_dossier = self.build_dossier(story_person_ids)
        story_facts, story_omitted = self._story_source_facts(story_dossier["facts"], story_person_ids)
        story_evidence = {str(fact["id"]): fact for fact in story_facts}
        source_digest = hashlib.sha256(
            json.dumps(story_facts, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).hexdigest()[:20]
        outline_key, outline = self._generate_story_outline(
            research_id,
            research,
            config,
            story_facts,
            story_evidence,
            source_digest,
        )
        story_key = hashlib.sha256(
            f"{research_id}:{outline_key}:{source_digest}:{config.provider}:{config.model}:story-v19-reader-retention".encode()
        ).hexdigest()[:20]
        story_path = CACHE_DIR / f"story-{story_key}.json"
        if story_path.exists():
            try:
                cached = json.loads(story_path.read_text(encoding="utf-8"))
                cached["ai"] = config.public
                cleaned_story = _clean_generated_text(str(cached.get("story") or ""))
                if cleaned_story != cached.get("story"):
                    cached["story"] = cleaned_story
                    cached["characterCount"] = len(cleaned_story)
                    story_path.write_text(json.dumps(cached, ensure_ascii=False, indent=2), encoding="utf-8")
                cached["cached"] = True
                return cached
            except (OSError, json.JSONDecodeError):
                pass
        failed_path = CACHE_DIR / f"story-attempt-{story_key}.json"
        if failed_path.exists():
            try:
                attempt = json.loads(failed_path.read_text(encoding="utf-8"))
                candidates = [
                    self._coalesce_story_paragraphs(
                        self._ensure_story_boundary(str(candidate), outline)
                    )
                    for candidate in attempt.get("candidates", [])
                    if str(candidate).strip()
                ]
                if candidates:
                    recovered_story = min(candidates, key=lambda candidate: self._story_candidate_rank(candidate, outline))
                    recovered_issues = [
                        *self._story_quality_issues(recovered_story),
                        *self._story_literary_issues(recovered_story, outline),
                    ]
                    if not recovered_issues:
                        payload = {
                            "storyId": story_key,
                            "researchId": research_id,
                            "generatedAt": datetime.now(timezone.utc).isoformat(),
                            "ai": config.public,
                            "cached": True,
                            "outline": outline,
                            "story": recovered_story,
                            "characterCount": len(recovered_story),
                            "pipeline": {
                                "outline": "本机模型 · 大纲会话",
                                "writing": "本机模型 · 已完成候选",
                            },
                            "stylePolicy": "完整关系网先经过开篇承诺、核心信息差、递进揭示与结尾偿还的独立大纲审校，再扩成连续小说；资料字段不入戏，虚构只填私人空白。",
                        }
                        story_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
                        return payload
            except (OSError, json.JSONDecodeError, AIResponseError):
                pass
        system = """你是中文历史微型小说作者。不得模仿、复刻或提及任何具体作家的独特文风。你的任务不是把大纲扩成说明文，而是让一个被历史记录的选择在读者眼前发生。人物要有此刻非做不可的欲望，对手也有合理目标；每一场都因上一场的选择而发生，结尾必须抵达大纲中的明确结果。

这篇小说首先是“人与人”的故事。relationshipCore 是主线，emotionalDebt 是暗流，relationshipTurn 是高潮。关系称谓不能只在开头介绍一次：每一场至少有一个动作改变两人的信任、依赖、亏欠、敬意、羞耻、恐惧或距离。情感必须通过选择表现，例如一个人本来可以自保，却因欠意替对方承担；本来敬重，却不得不公开反对；本来控制，却在最后放手。不要直接解释“他们的关系变了”，要让读者从谁先开口、谁替谁承受、谁没有回头、谁改变称呼与谁最后留下看出来。第三人或第四人的存在必须形成三角压力：他的到来、沉默、站队或损失，改变核心两个人下一步能做什么。

castFunctions 中的每一位入选人物都必须在正文主动做出一次选择，并让其他人物因此改变行动；relationshipThreads 中的每一条用户关系都必须兑现为具体场面、阻碍、交换或后果。三人必须三人都不可替换，四人必须四人都不可替换：删掉任何一人会导致故事因果链断裂，才算合格。不能把任何人降格为旁观者、信使、被回忆的名字或结尾才出现的说明。

可读性按成熟中文付费短篇执行。开头三至五句必须直接兑现 openingHook：一人正在做一个反常且会妨碍另一人的动作，关系已经裂开一道缝，读者知道失败会失去什么，并立刻产生 informationGap 中那个非追下去不可的问题。不要先报朝代、籍贯、官职和结局，也不要用一句“多年后他才知道”空喊悬念。第一千字内必须兑现 readerPromise 的方向，让读者确定这不是故弄玄虚。

正文严格沿 revealLadder 推进。每约六百至一千字至少完成一级有效揭示：给出新事实、新行动、新代价或新立场；让前文一个动作获得新的含义；立即改变至少一条人物关系。揭示不是凭空新增身份或事件，也不是作者故意把人物早已知道的常识藏起来。紧张段之后允许一个短暂喘息，让人物以为局面可控，再由下一项选择把代价推高；不要每段都反转，也不要连续两场只是回忆、气氛或心理反刍。

每一个细节都至少完成两件事：既让历史生活可感，又暴露人物所求、关系压力或选择代价。历史知识藏在人物必须遵守的规矩、承担的差事、失去的机会与说话分寸里，不作课堂讲解。对白必须像人在当场说的话：每一句都在请求、试探、遮掩、威胁、拒绝或挽留，不能由人物代替作者讲背景。叙述清楚、灵动、有节奏，可以有由人物处境反差生出的克制机锋，但不用现代网络用语，不耍贫嘴。古诗般的余味来自一个具体意象前后变义与人物没有说尽的话，不来自堆砌辞藻。

高潮必须让 irreversibleChoice 真正发生，并以行动兑现 relationshipTurn。结尾的 payoff 必须逐项偿还 openingHook、informationGap 与 readerPromise，让读者重新理解开篇中的动作、称呼或意象；它可以留下情感余波，但不能留下主线缺口，不能以“欲知后事”或突然收束冒充完整故事。

故事还要回答：一个人如何被具体时代塑造，又如何以一个有代价的选择反过来改变另一个人或眼前的局面。宿命感来自因果回声，不来自“宿命”“命运齿轮”“时代洪流”等词：开头那个尚可回头的动作、称呼、地方或小物，在结尾再次出现时已经无可挽回；读者比人物更早感觉到历史写死的结果正在逼近。开头三至五句必须出现一人妨碍另一人的动作，不能从天气、履历、独坐、看纸或泛论时代开始。

历史背景只能从已有官职处境、人物关系、日常动作和可感知的小事自然显影，绝不整段讲解。主角与大纲中的 humanCounterforce 必须真正在场交锋：两个人各有所求，动作与对话会改变下一步。开场必须兑现 openingCollision，中段必须让 midpointCost 真正发生，后段必须让 irreversibleChoice 成为一个人人看得见的动作。不得让主角长期独坐、看纸、想制度，也不得让合成人物成为供主角观看的苦难标本。语言清楚、克制、准确；古意来自句子的分寸、人物不肯说尽的话和结尾余波，不靠反复写雨、墨、纸、风、灯等万能意象，不堆生僻词、典故和空泛金句。anchorObject 与 recurringImage 全文各最多出现三次；一段意思只说一次，严禁每句对白后再解释一遍潜台词。全文写成连续小说，不要把每一句对白或每个动作单独切成一段。

硬史实不能改；只有真实记录包支持的姓名、官职、关系、行动与后果才能写成确定事实。资料保存的真人原话必须逐字保留，不得改写或拆成伪造的多轮问答。在大纲明确标为 fictionSpace 的私人空白里，可以为真实人物写少量克制的虚构私人对白，让他们试探、隐瞒、请求或拒绝；这些对白不得承载新的官职、制度、政策、公开事件、人物关系或历史后果，不得伪称引自史料，并须在文末边界说明“私人对白为文学虚构”。若一句话只是解释背景或主题，就删掉，让动作承担。

虚构合成人物只承接资料已明确的群体处境，其姓名与私人动作必须在文末边界说明。绝不能虚构制度、办事流程、政策内容、公开奏议细节、新的官职、新的关系和新的历史事件；绝不能把资料字段变成古人手中的“关系文书”。正文世界里的人不知道自己活在资料中，因此正文禁止出现“史料、资料、记载、据载、后人、考据、证据”等考据旁白；不知道的事情直接不写，只在文末边界说明。"""
        story_task = """严格执行审校后的完整大纲，写一篇可以独立阅读的中文历史短篇小说，目标 5200–8000 字符、五至七场，篇幅服从事件本身。前三至五句完整兑现 openingHook；全文只追问 informationGap 中的一个核心问题，并让 readerPromise 一直清楚可感。按 revealLadder 的顺序逐级揭示，每一级都要让前文获得新含义、改变至少一条人物关系并把人物逼向下一场；不能把大纲字段逐项翻译成正文。

castFunctions 中每一位入选人物都必须主动做出改变别人行动的选择；relationshipThreads 中每一条用户关系都必须兑现为具体场面、阻碍、交换或后果，删掉任何一个人物都会让因果链断裂。每场结束时，关系网至少有一处信任、亏欠、依赖、判断或距离发生变化。中段让 midpointCost 真实发生；高潮让 irreversibleChoice 成为人人看得见的动作，并兑现 relationshipTurn；结尾用 payoff 偿还开篇承诺、核心信息差和全部主要关系，不留下未完成主线。

历史知识只进入人物的行动条件，不写政策说明和内心论文。资料保存的原话逐字采用；fictionSpace 内允许少量不承载新史实的私人对白，并在文末标明。对白只用于请求、试探、遮掩、威胁、拒绝或挽留，禁止每句原话后复述其含义。正文绝不谈资料或写作边界；结尾让开头动作、称呼或意象变义回返，抵达 documentedOutcome 后收在一个克制动作上。文末再附不超过 220 字的《史实与虚构边界》，列出核心史实、合成人物和虚构私人场景及对白。"""
        user = json.dumps(
            {
                "task": story_task,
                "outline": outline,
                "research": self._story_research_context(research),
                "storySourceCoverage": {
                    "databaseRecordsRead": story_dossier["recordTotal"],
                    "recordsPassedToWriting": len(story_facts),
                    "recordsOmittedForContext": story_omitted,
                },
                "storySourceFacts": story_facts,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        )
        story = AIClient(config).complete(
            system,
            user,
            json_mode=False,
            max_tokens=5200 if config.is_ollama else 10500,
            temperature=0.64,
            timeout=CODEX_STORY_TIMEOUT,
        )
        story = self._coalesce_story_paragraphs(self._ensure_story_boundary(story, outline))
        candidates = [story]
        issues = [*self._story_quality_issues(story), *self._story_literary_issues(story, outline)]
        if issues:
            revision_system = """你是中文历史短篇小说的定稿编辑。只重写现有原稿，不添加新的真实人物关系、新年代地点、新官职、新制度或新事实。先修关系线：relationshipCore 必须贯穿全文，emotionalDebt 必须通过行动可见，relationshipTurn 必须在高潮真正发生；castFunctions 中的三人或四人必须全部主动做决定并付出关系代价，relationshipThreads 中用户画出的每一条边都必须改变一场戏。任何人只报姓名、当信使、被回忆或围观都不合格；每一场结束时至少一条关系中的信任、依赖、亏欠、判断或距离都要改变。

先修读者体验：前三至五句必须兑现 openingHook，并让读者明确在追问 informationGap；第一千字内要让 readerPromise 的方向可感。逐项核对 revealLadder，每一级都必须加入新事实、行动、代价或立场，重释前文并改变人物关系；没有关系变化的“反转”删掉，缺少的揭示只能从大纲和现有事实补回。高潮必须兑现 irreversibleChoice，结尾 payoff 必须偿还开篇承诺、核心信息差与所有主要关系，不能突然停笔或用主题总结代替闭环。

资料包 notes 已有原话必须逐字保留。大纲 fictionSpace 内不承载新事实的虚构私人对白可以保留或重写，但不得伪称史料原话，且文末边界必须说明。把政策说明和内心论文改成人物现场摩擦，让对手有自己的目标与选择；删去正文中的史料、资料、记载、后人等考据旁白，删去伪造公文手续、资料字段、万能雨墨纸意象、人物评价、主题总结、空泛古意和履历过场。对白必须像当场说的话，每句都在请求、试探、遮掩、威胁、拒绝或挽留。宿命感用开头动作或称呼在结尾变义回返实现，不许喊“宿命”或“时代洪流”。一个道具或意象最多出现三次，一段意思只说一次。全文保持连续小说的段落容量，不写成分镜或台词本。只输出定稿，不写编辑说明。"""
            revision_task = """把原稿定稿为目标 5200–8000 字符的完整历史短篇，逐项修掉验收问题，不增加新的历史事件。保留一个题目，用 22–70 个有容量的自然段写完；对白只在能改变行动或关系时出现。开场兑现 openingHook，中段让 midpointCost 与四至六级 revealLadder 逐步发生，后段以 irreversibleChoice 兑现 relationshipTurn；三人或四人必须全部主动改变别人，每条用户关系都要影响场面或后果。结尾用 payoff 回收开头动作或称呼、核心信息差和人物关系，再抵达明确后果并克制收束；最后另起《史实与虚构边界》且不超过 220 字。"""
            revision_user = json.dumps(
                {
                    "task": revision_task,
                    "acceptanceProblems": issues,
                    "outline": outline,
                    "storySourceFacts": story_facts,
                    "originalCharacterCount": len(story),
                    "originalDraft": story,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
            story = AIClient(config).complete(
                revision_system,
                revision_user,
                json_mode=False,
                max_tokens=10500,
                temperature=0.42,
                timeout=CODEX_STORY_TIMEOUT,
            )
            story = self._coalesce_story_paragraphs(self._ensure_story_boundary(story, outline))
            candidates.append(story)
        story = min(candidates, key=lambda candidate: self._story_candidate_rank(candidate, outline))
        remaining_issues = [*self._story_quality_issues(story), *self._story_literary_issues(story, outline)]
        if remaining_issues:
            final_system = """你是小说排版、读者节奏与关系闭环的最后编辑。保持现有故事的历史核心、人物选择、结局、主要场景和史实边界，不增加任何事实。把碎片化文本织成连续小说，让关键对白嵌入动作与叙述段，但绝不能删光人物对话。前三至五句保住开篇钩子；四至六级揭示保住递进，每一级都重释前文并改变人物关系；结尾保住对 openingHook、informationGap 和 readerPromise 的偿还。删除的只是正文中的史料、资料、记载、后人、考据等幕后说明；文末《史实与虚构边界》必须完整保留或按大纲恢复。只输出完整定稿，不写说明。"""
            final_task = """只修复列出的明确问题，不扩写新历史情节。题目单独一段，正文保留真正改变行动的引号对白，并把对白放回有动作和叙述的段落中；三人或四人和全部用户关系仍须处在完整因果链中；开篇关系裂口、核心信息差、递进揭示、不可逆选择和结尾偿还不得丢失。《史实与虚构边界》单独一段且不得缺失，必须写明核心史实，以及大纲中若有合成人物与私人场景则属于虚构。总长目标 5000–8500 字符，历史内容与故事结局不变。"""
            final_user = json.dumps(
                {
                    "task": final_task,
                    "acceptanceProblems": remaining_issues,
                    "outline": outline,
                    "currentDraft": story,
                },
                ensure_ascii=False,
                separators=(",", ":"),
            )
            repaired_story = AIClient(config).complete(
                final_system,
                final_user,
                json_mode=False,
                max_tokens=10500,
                temperature=0.24,
                timeout=CODEX_STORY_TIMEOUT,
            )
            repaired_story = self._coalesce_story_paragraphs(
                self._ensure_story_boundary(repaired_story, outline)
            )
            candidates.append(repaired_story)
            story = min(candidates, key=lambda candidate: self._story_candidate_rank(candidate, outline))
            remaining_issues = [*self._story_quality_issues(story), *self._story_literary_issues(story, outline)]
        if remaining_issues:
            failed_path.write_text(
                json.dumps(
                    {"outline": outline, "candidates": candidates, "issues": remaining_issues},
                    ensure_ascii=False,
                    indent=2,
                ),
                encoding="utf-8",
            )
            raise AIResponseError("小说已写完，但没有通过故事性验收：" + "；".join(remaining_issues))
        payload = {
            "storyId": story_key,
            "researchId": research_id,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "ai": config.public,
            "cached": False,
            "outline": outline,
            "story": story,
            "characterCount": len(story),
            "pipeline": {
                "outline": "本机模型 · 大纲会话",
                "writing": "本机模型 · 写作会话",
            },
            "stylePolicy": "完整关系网先经开篇承诺、核心信息差、递进揭示与结尾偿还的独立大纲审校，再扩成连续小说；硬史实不动，虚构只填私人空白。",
        }
        story_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        return payload

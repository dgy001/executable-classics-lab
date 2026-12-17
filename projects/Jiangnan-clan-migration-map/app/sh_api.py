"""上海图书馆开放数据客户端。上游不可用时静默降级，不阻断寻根演示。"""

from __future__ import annotations

import os
from typing import Any
from urllib.parse import quote

import httpx

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
}


def _base() -> str:
    return os.getenv("SH_LIB_BASE_URL", "https://data1.library.sh.cn").rstrip("/")


def _key() -> str:
    return os.getenv("SH_LIB_API_KEY", "").strip()


async def api_status() -> dict[str, Any]:
    key = _key()
    if not key or key.startswith("your_"):
        return {"online": False, "reason": "未配置 SH_LIB_API_KEY"}
    try:
        async with httpx.AsyncClient(timeout=8.0, headers=DEFAULT_HEADERS, follow_redirects=True) as client:
            r = await client.get(f"{_base()}/jp/familyname/{quote('陈', safe='')}", params={"key": key})
            if r.status_code == 200:
                return {"online": True, "status_code": 200}
            return {"online": False, "status_code": r.status_code, "reason": "上游返回非 200"}
    except Exception as exc:  # noqa: BLE001
        return {"online": False, "reason": str(exc)}


def _label(payload: dict[str, Any]) -> str:
    labels = payload.get("label")
    if isinstance(labels, list):
        for lang in ("chs", "cht", "en"):
            for item in labels:
                if isinstance(item, dict) and item.get("@language") == lang and item.get("@value"):
                    return str(item["@value"]).strip()
    if isinstance(labels, str):
        return labels.strip()
    return ""


async def enrich_from_library(surname: str) -> dict[str, Any]:
    """拉取姓氏介绍与谱目 URI；失败则返回 offline 标记。"""
    key = _key()
    out: dict[str, Any] = {"online": False, "surname": surname, "family": None, "works": [], "note": ""}
    if not key or key.startswith("your_"):
        out["note"] = "演示模式：使用本地迁徙图谱与跨馆消歧样本"
        return out

    try:
        async with httpx.AsyncClient(timeout=12.0, headers=DEFAULT_HEADERS, follow_redirects=True) as client:
            fam = await client.get(
                f"{_base()}/jp/familyname/{quote(surname, safe='')}",
                params={"key": key},
            )
            works = await client.get(
                f"{_base()}/jp/work/data",
                params={"familyname": surname, "pageNum": 1, "key": key},
            )
            if fam.status_code == 200:
                data = fam.json()
                if isinstance(data, dict):
                    out["family"] = {
                        "title": _label(data) or surname,
                        "description": data.get("description") or "",
                        "uri": data.get("@id") or "",
                    }
                    out["online"] = True
            if works.status_code == 200:
                payload = works.json()
                graph = payload.get("@graph") if isinstance(payload, dict) else []
                if isinstance(graph, list):
                    for row in graph[:12]:
                        if not isinstance(row, dict):
                            continue
                        out["works"].append(
                            {
                                "person_uri": row.get("@id") or "",
                                "work_uri": row.get("relatedWork") or "",
                            }
                        )
                    out["online"] = True
            if not out["online"]:
                out["note"] = f"上游暂不可用（family={fam.status_code}, works={works.status_code}），已回退本地图谱"
            else:
                out["note"] = "已合并上海图书馆家谱知识库实时结果"
    except Exception as exc:  # noqa: BLE001
        out["note"] = f"上游暂不可用：{exc}；已回退本地图谱"
    return out

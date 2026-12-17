"""跨馆人名 / 地名实体消歧。

同一宗族在沪苏浙皖四馆著录差异很大：繁简、异体、郡望别称、旧府县名、
堂号异写、人名敬称等。本模块给出可解释的归一化与证据链，便于论文与评审展示。
"""

from __future__ import annotations

import re
from typing import Any

from app.data_store import load_json

_SIMP_TRAD = str.maketrans(
    {
        "蘇": "苏",
        "縣": "县",
        "國": "国",
        "陽": "阳",
        "寧": "宁",
        "無": "无",
        "錫": "锡",
        "華": "华",
        "漢": "汉",
        "應": "应",
        "鎮": "镇",
        "滬": "沪",
        "陳": "陈",
        "張": "张",
        "劉": "刘",
        "楊": "杨",
        "馮": "冯",
        "顧": "顾",
        "吳": "吴",
        "陸": "陆",
        "齊": "齐",
        "齊": "齐",
    }
)


def _norm_text(text: str) -> str:
    t = text.strip().translate(_SIMP_TRAD)
    t = t.replace("　", "").replace(" ", "")
    t = re.sub(r"[（(].*?[）)]", "", t)
    for noise in ("府", "直隶州", "州", "省", "市", "地区", "专区"):
        # keep 州 in place names like 杭州 carefully — strip only trailing admin suffix
        pass
    t = t.replace("省", "").replace("市", "")
    return t


def resolve_place(query: str) -> dict[str, Any]:
    places = load_json("places.json")
    aliases = places.get("aliases", {})
    canonicals = places.get("canonical", {})
    raw = query.strip()
    key = _norm_text(raw)

    # Prefer longest alias match (e.g. 苏州府吴县 > 苏州)
    best_alias = None
    best_cid = None
    best_conf = 0.0
    for alias, cid in aliases.items():
        a = _norm_text(alias)
        if not a:
            continue
        conf = 0.0
        if a == key:
            conf = 0.95
        elif key.endswith(a) or a in key:
            # longer alias wins for compound catalog forms
            conf = 0.82 + min(len(a), 12) * 0.01
        elif alias in raw:
            conf = 0.78
        if conf > best_conf:
            best_conf = conf
            best_alias = alias
            best_cid = cid

    if best_cid and best_conf >= 0.78:
        node = canonicals.get(best_cid, {})
        return {
            "input": raw,
            "canonical_id": best_cid,
            "name": node.get("name", best_cid),
            "modern": node.get("modern", ""),
            "province": node.get("province", ""),
            "lat": node.get("lat"),
            "lng": node.get("lng"),
            "confidence": round(min(best_conf, 0.98), 2),
            "method": "alias_gazetteer",
            "matched_alias": best_alias,
        }

    # fuzzy contains
    best = None
    best_score = 0.0
    for cid, node in canonicals.items():
        name = node.get("name", "")
        modern = node.get("modern", "")
        score = 0.0
        if key == _norm_text(name) or key == _norm_text(modern):
            score = 0.95
        elif key and (key in _norm_text(name) or key in _norm_text(modern) or _norm_text(name) in key):
            score = 0.7
        if score > best_score:
            best_score = score
            best = (cid, node)

    if best and best_score >= 0.7:
        cid, node = best
        return {
            "input": raw,
            "canonical_id": cid,
            "name": node.get("name", cid),
            "modern": node.get("modern", ""),
            "province": node.get("province", ""),
            "lat": node.get("lat"),
            "lng": node.get("lng"),
            "confidence": best_score,
            "method": "fuzzy_gazetteer",
            "matched_alias": None,
        }

    return {
        "input": raw,
        "canonical_id": None,
        "name": raw,
        "modern": raw,
        "province": "",
        "lat": None,
        "lng": None,
        "confidence": 0.2,
        "method": "unresolved",
        "matched_alias": None,
    }


def explain_place_variants(query: str) -> list[dict[str, Any]]:
    variants = load_json("cross_lib_variants.json").get("places", [])
    resolved = resolve_place(query)
    cid = resolved.get("canonical_id")
    hits = []
    for row in variants:
        if cid and row.get("canonical_id") == cid:
            hits.append(row)
        elif query in row.get("surface_forms", []) or any(query in s for s in row.get("surface_forms", [])):
            hits.append(row)
    if not hits and cid:
        # synthesize from aliases
        places = load_json("places.json")
        forms = [a for a, i in places.get("aliases", {}).items() if i == cid]
        libs = ["上海图书馆", "南京图书馆", "浙江图书馆", "安徽图书馆"]
        for i, form in enumerate(forms[:4]):
            hits.append(
                {
                    "library": libs[i % 4],
                    "catalog_form": form,
                    "canonical_id": cid,
                    "note": "由地理名词表别名映射",
                }
            )
    return hits


def resolve_person_mentions(name: str, surname: str | None = None) -> dict[str, Any]:
    people = load_json("cross_lib_variants.json").get("persons", [])
    needle = _norm_text(name)
    matches = []
    for row in people:
        forms = [_norm_text(x) for x in row.get("surface_forms", [])]
        if needle in forms or any(needle in f or f in needle for f in forms if f):
            if surname and row.get("surname") and surname != row.get("surname"):
                continue
            matches.append(row)
    return {
        "query": name,
        "surname": surname,
        "matches": matches,
        "method": "cross_library_variant_index",
        "note": "同一人物在四馆可能分别著录为字、号、谱名、敬称或缺字号",
    }

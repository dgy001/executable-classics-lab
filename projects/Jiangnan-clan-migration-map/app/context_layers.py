"""Match official multi-library datasets to a route stop without fabricating records."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from app.data_store import load_json


@lru_cache(maxsize=1)
def source_catalog() -> dict[str, Any]:
    return load_json("library_layers.json")


def _year_matches(layer: dict[str, Any], year: int | None) -> bool:
    minimum = layer.get("year_min")
    maximum = layer.get("year_max")
    if year is None:
        return minimum is None and maximum is None
    return (minimum is None or year >= minimum) and (maximum is None or year <= maximum)


def _place_matches(layer: dict[str, Any], stop: dict[str, Any]) -> bool:
    haystack = " ".join(
        str(value or "")
        for value in (
            stop.get("place"),
            stop.get("place_id"),
            (stop.get("disambiguation") or {}).get("name"),
            (stop.get("disambiguation") or {}).get("modern"),
            (stop.get("disambiguation") or {}).get("province"),
        )
    )
    return any(str(place) in haystack for place in layer.get("places") or [])


def _category(layer: dict[str, Any]) -> str:
    if layer.get("category"):
        return str(layer["category"])
    text = f"{layer.get('dataset', '')} {layer.get('media', '')}"
    rules = (
        (("家谱", "谱目", "世系"), "谱系证据"),
        (("报刊", "报纸", "剪报", "新闻"), "报刊与社会"),
        (("人物", "传记", "人名"), "人物网络"),
        (("诗", "古籍", "木刻"), "古籍与诗文"),
        (("建筑", "文物", "老街", "街巷"), "城市与建筑"),
        (("视频", "照片", "图像", "影音"), "真实视听"),
        (("机构", "道路", "交通", "坐标"), "现实坐标"),
    )
    for words, category in rules:
        if any(word in text for word in words):
            return category
    return "时代语境"


def layers_for_stop(stop: dict[str, Any], limit: int | None = None) -> list[dict[str, Any]]:
    """Return every place/era candidate and keep proof, context and media boundaries explicit."""
    try:
        year = int(stop.get("year")) if stop.get("year") is not None else None
    except (TypeError, ValueError):
        year = None

    matched: list[dict[str, Any]] = []
    for layer in source_catalog().get("layers", []):
        scope = layer.get("scope")
        if not _year_matches(layer, year):
            continue
        if scope == "place" and not _place_matches(layer, stop):
            continue
        if scope not in {"base", "era", "place"}:
            continue

        if scope == "base":
            reason = "贯穿全程的基础数据"
            strength = "全程"
        elif scope == "era":
            reason = f"与{stop.get('era') or '该年代'}时间范围相符"
            strength = "同代"
        else:
            reason = f"与「{stop.get('place') or '该站'}」地点相符"
            strength = "同地"

        matched.append(
            {
                **layer,
                "match_reason": reason,
                "match_strength": strength,
                "category": _category(layer),
                "evidence_level": (
                    "候选原始史料"
                    if layer.get("relation") == "direct-candidate"
                    else "关联时代语境"
                ),
                "verified_record": False,
            }
        )

    matched.sort(key=lambda item: int(item.get("priority") or 0), reverse=True)
    return matched if limit is None else matched[:limit]


def reality_profile(layers: list[dict[str, Any]]) -> dict[str, Any]:
    categories: dict[str, int] = {}
    for layer in layers:
        category = str(layer.get("category") or "时代语境")
        categories[category] = categories.get(category, 0) + 1
    return {
        "layer_count": len(layers),
        "provider_count": len({item.get("library") for item in layers if item.get("library")}),
        "categories": [
            {"name": name, "count": count}
            for name, count in sorted(categories.items(), key=lambda pair: (-pair[1], pair[0]))
        ],
        "direct_candidates": sum(
            1 for item in layers if item.get("relation") == "direct-candidate"
        ),
        "real_media_layers": sum(
            1
            for item in layers
            if any(
                token in str(item.get("media") or "")
                for token in ("图像", "图片", "照片", "视频", "影音", "音视频")
            )
        ),
    }


def catalog_summary() -> dict[str, Any]:
    catalog = source_catalog()
    layers = catalog.get("layers", [])
    providers = catalog.get("providers", [])
    return {
        "updated": catalog.get("updated"),
        "catalog_url": catalog.get("catalog_url"),
        "note": catalog.get("note"),
        "dataset_count": len(layers),
        "resource_count": catalog.get("resource_count") or len(layers),
        "library_count": len(providers)
        or len({item.get("library") for item in layers if item.get("library")}),
        "declared_scale": catalog.get("declared_scale"),
        "time_span": catalog.get("time_span"),
        "providers": providers,
        "layers": layers,
    }

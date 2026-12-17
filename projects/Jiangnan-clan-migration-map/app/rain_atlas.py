"""A place-and-time atlas assembled from the competition's official data catalog.

The rain atlas is deliberately not a record search result.  It describes which
official collections can illuminate a coordinate and a time depth, while
keeping catalogue-level associations separate from verified primary records.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from app.context_layers import layers_for_stop, source_catalog
from app.data_store import load_json


PLACE_IDS = (
    "huizhou",
    "shexian",
    "hangzhou",
    "shaoxing",
    "ningbo",
    "huzhou",
    "jiaxing",
    "suzhou",
    "wujiang",
    "kunshan",
    "wuxi",
    "changzhou",
    "nanjing",
    "zhenjiang",
    "yangzhou",
    "nantong",
    "haimen",
    "qingpu",
    "songjiang",
    "jiading",
    "chongming",
    "shanghai",
)

TIME_DEPTHS = (
    {
        "id": "tang",
        "year": 742,
        "label": "盛唐",
        "caption": "诗路与州郡",
        "weather": "疏雨",
    },
    {
        "id": "song",
        "year": 1127,
        "label": "南宋",
        "caption": "水城与书香",
        "weather": "烟雨",
    },
    {
        "id": "ming",
        "year": 1522,
        "label": "明代",
        "caption": "市镇与刻书",
        "weather": "梅雨",
    },
    {
        "id": "opening",
        "year": 1843,
        "label": "开埠",
        "caption": "江海相接",
        "weather": "急雨",
    },
    {
        "id": "modern",
        "year": 1935,
        "label": "一九三五",
        "caption": "报刊、电影与城市之声",
        "weather": "夜雨",
    },
    {
        "id": "today",
        "year": 2026,
        "label": "今日",
        "caption": "历史落在现实坐标",
        "weather": "雨后",
    },
)

EXCLUDED_LAYER_IDS = {
    "shl-genealogy",
    "cadal-behavior",
}

PLACE_NOTES = {
    "huizhou": "山路把木、墨、商旅与乡土记忆带向江河。",
    "shexian": "一座古城在牌坊、谱志与地方影像之间显形。",
    "hangzhou": "湖山、诗路与刻书在同一层雨幕里重叠。",
    "shaoxing": "水巷保存着地名、人物与近代书写的回声。",
    "ningbo": "港口让地方记忆沿海路进入更大的城市网络。",
    "huzhou": "丝、书画与水乡地名沿太湖彼此照见。",
    "jiaxing": "运河、市镇与近现代地方文献在雨中接续。",
    "suzhou": "人物、园林与桃花坞图像让城市纹理浮出水面。",
    "wujiang": "水网连接古镇、诗笺与江南近代文化社群。",
    "kunshan": "旧县名、人物与今日城市在同一坐标上折叠。",
    "wuxi": "太湖与运河共同塑造市镇、工业和文化流动。",
    "changzhou": "运河城市的古今层次沿水岸逐层展开。",
    "nanjing": "文学、人物与近现代影像在城墙内外聚集。",
    "zhenjiang": "江河交汇处留下渡口、城市影像与时代转折。",
    "yangzhou": "运河、盐业、人物与教育网络在此交织。",
    "nantong": "老街巷和多媒体地方志把近代城市带回眼前。",
    "haimen": "江海之间，老城镇与地方生活仍可被听见。",
    "qingpu": "水乡地名、桥梁与今日公共文化坐标彼此对准。",
    "songjiang": "府城沿革、历史建筑与上海城市扩展在此相遇。",
    "jiading": "地方故事与城市现实共同保存一方日常。",
    "chongming": "岛屿风物、民俗与地方曲艺从水面传来。",
    "shanghai": "报刊、电影、音乐、机构与建筑构成密度最高的雨区。",
}


def _category(layer: dict[str, Any]) -> str:
    text = f"{layer.get('dataset', '')} {layer.get('media', '')}"
    rules = (
        (("地名", "道路", "坐标", "交通"), "地"),
        (("诗", "古籍", "木刻", "刻书"), "文"),
        (("报刊", "报纸", "出版", "剪报"), "报"),
        (("电影", "音乐", "影音", "曲艺", "视频"), "声"),
        (("建筑", "文物", "老街", "古镇"), "城"),
        (("人物", "传记", "人名"), "人"),
        (("艺术", "年画", "图像", "照片"), "像"),
        (("民俗", "非遗", "地方文化"), "俗"),
    )
    for words, category in rules:
        if any(word in text for word in words):
            return category
    return "史"


def _public_layer(layer: dict[str, Any]) -> dict[str, Any]:
    return {
        key: value
        for key, value in {
            "id": layer.get("id"),
            "library": layer.get("library"),
            "dataset": layer.get("dataset"),
            "count": layer.get("count"),
            "media": layer.get("media"),
            "description": layer.get("description"),
            "visual_hook": layer.get("visual_hook"),
            "source_url": layer.get("source_url"),
            "scope": layer.get("scope"),
            "relation": layer.get("relation"),
            "match_reason": layer.get("match_reason"),
            "match_strength": layer.get("match_strength"),
            "mark": _category(layer),
            "verified_record": False,
        }.items()
        if value not in (None, "", [])
    }


def _layers_at(place: dict[str, Any], time_depth: dict[str, Any]) -> list[dict[str, Any]]:
    stop = {
        "place": place["name"],
        "place_id": place["id"],
        "year": time_depth["year"],
        "era": time_depth["label"],
        "disambiguation": place,
    }
    candidates = [
        layer
        for layer in layers_for_stop(stop)
        if layer.get("id") not in EXCLUDED_LAYER_IDS
    ]
    return [_public_layer(layer) for layer in candidates]


@lru_cache(maxsize=1)
def build_rain_atlas() -> dict[str, Any]:
    places = load_json("places.json").get("canonical", {})
    catalog = source_catalog()
    cells: list[dict[str, Any]] = []

    for place_id in PLACE_IDS:
        raw = places.get(place_id)
        if not raw:
            continue
        place = {"id": place_id, **raw}
        depths = []
        provider_ids: set[str] = set()
        layer_ids: set[str] = set()
        for depth in TIME_DEPTHS:
            layers = _layers_at(place, depth)
            provider_ids.update(
                str(layer["library"]) for layer in layers if layer.get("library")
            )
            layer_ids.update(str(layer["id"]) for layer in layers if layer.get("id"))
            depths.append(
                {
                    **depth,
                    "layers": layers,
                    "intensity": min(1.0, 0.18 + len(layers) / 12),
                    "provider_count": len(
                        {layer.get("library") for layer in layers if layer.get("library")}
                    ),
                }
            )

        cells.append(
            {
                **place,
                "note": PLACE_NOTES.get(
                    place_id, "地名、人物与馆藏在这一坐标上形成一片记忆雨区。"
                ),
                "depths": depths,
                "layer_count": len(layer_ids),
                "provider_count": len(provider_ids),
            }
        )

    return {
        "title": "江南雨谱",
        "subtitle": "一滴雨，唤醒一方水土",
        "statement": (
            "以地点与年代为经纬，将地名、人物、诗词、报刊、影像、声音、"
            "建筑与今日公共数据叠合在一张可感知的江南文化记忆图上。"
        ),
        "boundary": (
            "当前呈现为官方数据集目录级关联；只有打开并核验具体记录后，"
            "才可作为原始史料引用。AIGC仅用于空间与气氛重构。"
        ),
        "time_depths": list(TIME_DEPTHS),
        "cells": cells,
        "catalog": {
            "updated": catalog.get("updated"),
            "catalog_url": catalog.get("catalog_url"),
            "declared_scale": catalog.get("declared_scale"),
            "time_span": catalog.get("time_span"),
            "resource_count": catalog.get("resource_count"),
            "provider_count": len(catalog.get("providers") or []),
            "layer_count": len(catalog.get("layers") or []),
            "providers": catalog.get("providers") or [],
        },
    }

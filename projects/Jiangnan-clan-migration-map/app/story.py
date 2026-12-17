"""Enrich branch paths into map segments + generation timeline for C-end storytelling."""

from __future__ import annotations

import math
from typing import Any

from app.corridor import curve_geometry
from app.context_layers import layers_for_stop, reality_profile
from app.disambiguation import explain_place_variants, resolve_place

# 迁徙类型 → 展示色（地图折线）
TYPE_META = {
    "战乱": {"color": "#c45c48", "label": "战乱迁徙"},
    "仕宦": {"color": "#6a8caf", "label": "仕宦迁徙"},
    "经商": {"color": "#c9a86c", "label": "经商迁徙"},
    "婚姻": {"color": "#b07a9a", "label": "婚姻迁徙"},
    "垦殖": {"color": "#7fad9a", "label": "垦殖定居"},
    "文教": {"color": "#8f9eb5", "label": "文教迁徙"},
    "工业": {"color": "#9a8b6e", "label": "实业迁徙"},
    "政区": {"color": "#7d9aa5", "label": "政区并入"},
    "推演": {"color": "#6e7f78", "label": "推演路径"},
    "途经": {"color": "#5f8f7e", "label": "走廊途经"},
}


def _infer_type(
    from_place: str,
    to_place: str,
    event: str,
    era: str,
    year: int | None = None,
) -> str:
    """Infer migration type from place/event/era. Prefer concrete types over 推演."""
    event = event or ""
    era = era or ""
    # Corridor fillers stay neutral until _propagate_via_types inherits the hop type
    if "途经" in event or "途经" in era:
        return "途经"
    text = f"{from_place}{to_place}{event}{era}"

    # Strong lexical rules (order = priority)
    rules = [
        (("战", "乱", "南渡", "避乱", "避兵", "逃难", "兵燹"), "战乱"),
        (("并入", "区划", "建市", "行政区"), "政区"),
        (("设厂", "纱厂", "工厂", "实业", "工业"), "工业"),
        (("盐商", "丝业", "茶商", "钱庄", "商帮", "宁波帮", "开埠", "贸易", "经商", "贾"), "经商"),
        (("商", "丝", "茶"), "经商"),
        (("科举", "仕宦", "入仕", "知县", "知府", "幕僚", "官游"), "仕宦"),
        (("赘", "联姻", "婚迁", "婚姻"), "婚姻"),
        (("书院", "报馆", "出版", "办学", "就学", "游学"), "文教"),
        (("著籍", "定著", "定居", "垦", "围", "厅", "郡望"), "垦殖"),
    ]
    for keys, typ in rules:
        if any(k in text for k in keys):
            return typ

    # Bare 迁沪 / 入沪 / 迁往：无强关键词时按定居，不因「到上海」就标经商
    moving_in = any(k in event for k in ("迁沪", "入沪", "迁往", "迁入", "迁临")) or (
        to_place in {"上海", "沪"} and any(k in event for k in ("迁", "入"))
    )
    if moving_in:
        y = year
        if y is None:
            for token, approx in (
                ("唐", 750),
                ("宋", 1150),
                ("元", 1300),
                ("明", 1500),
                ("清", 1850),
                ("民", 1925),
            ):
                if token in era or token in event:
                    y = approx
                    break
        if y is not None and y < 1400:
            return "战乱"
        return "垦殖"

    if "推演" in text:
        return "推演"
    return "垦殖"


def _propagate_via_types(stops: list[dict[str, Any]]) -> None:
    """Vias marked 途经 inherit the next hop's real type (war hop stays war, etc.)."""
    for i in range(len(stops) - 2, -1, -1):
        cur = stops[i]
        if cur.get("migration_type") != "途经":
            continue
        nxt = stops[i + 1].get("migration_type")
        if nxt and nxt != "途经":
            cur["migration_type"] = nxt


def _inherit_weak_types(stops: list[dict[str, Any]]) -> None:
    """Replace 推演 (and empty) with the nearest previous concrete type."""
    weak = {None, "", "推演"}
    concrete = None
    for stop in stops:
        t = stop.get("migration_type")
        if t and t not in weak and t != "途经":
            concrete = t
        elif t in weak or not t:
            if concrete:
                stop["migration_type"] = concrete
            else:
                stop["migration_type"] = "垦殖"


def _edge_evidence(
    surname: str,
    branch: dict[str, Any],
    frm: dict[str, Any],
    to: dict[str, Any],
) -> list[dict[str, Any]]:
    """Build per-edge evidence bubbles: catalog variants + genealogy labels."""
    rows: list[dict[str, Any]] = []
    place_name = frm.get("place") or ""
    variants = explain_place_variants(place_name) if place_name else []
    for v in variants[:3]:
        rows.append(
            {
                "kind": "place_disambiguation",
                "library": v.get("library") or "",
                "title": f"地名著录：{v.get('catalog_form') or place_name}",
                "snippet": v.get("note") or "跨馆地名异写，已归一到同一规范实体",
                "canonical": resolve_place(place_name).get("modern") or place_name,
            }
        )
    for ev in (branch.get("evidence") or [])[:3]:
        rows.append(
            {
                "kind": "genealogy",
                "library": ev.get("library") or "",
                "title": ev.get("label") or "谱目",
                "snippet": (
                    f"支撑「{frm.get('place')}→{to.get('place')}」："
                    f"{branch.get('name') or surname}氏 · {ev.get('type') or '文献'}"
                ),
                "uri": ev.get("uri") or "",
            }
        )
    if not rows:
        rows.append(
            {
                "kind": "inference",
                "library": "演示引擎",
                "title": f"{frm.get('place')} → {to.get('place')}",
                "snippet": "由支系路径与地理名词表推断；待补谱目原文摘句",
                "uri": "",
            }
        )
    return rows


def _node_story(
    surname: str,
    branch: dict[str, Any],
    stop: dict[str, Any],
    prev: dict[str, Any] | None,
    nxt: dict[str, Any] | None,
    index: int,
    total: int,
) -> dict[str, Any]:
    """Narrative card for a clicked path node."""
    place = stop.get("place") or "此地"
    kind = stop.get("stop_kind_label") or stop.get("stop_kind") or "站"
    era = stop.get("era") or ""
    year = stop.get("year")
    event = stop.get("event") or ""
    mig = stop.get("migration_label") or stop.get("migration_type") or ""
    hall = branch.get("hall") or ""
    jw = branch.get("junwang") or ""
    branch_name = branch.get("name") or f"{surname}氏支系"
    inferred = bool(stop.get("inferred"))
    prev_p = (prev or {}).get("place") or ""
    next_p = (nxt or {}).get("place") or ""

    if stop.get("stop_kind") == "junwang":
        title = f"{place}：{surname}氏郡望起点"
        parts = [
            f"「{branch_name}」一支，郡望系于{place}" + (f"（{jw}）" if jw and jw != place else "") + "。",
            f"{era}年间在此形成姓望。" if era else "早期在此形成姓望。",
        ]
        if event and event not in {"郡望", "郡望形成", place}:
            parts.append(event if event.endswith("。") else event + "。")
        parts.append("从这里开始，谱系逐渐南迁，最终走向迁入地。")
    elif stop.get("stop_kind") in {"destination", "shanghai"}:
        title = f"{place}：迁入落脚"
        parts = [
            f"第{index + 1}站，也是此程终点。",
            f"「{surname}」氏自{prev_p or '祖地'}一带迁入{place}。",
        ]
        if year:
            parts.append(f"约公元{year}年。")
        if event:
            parts.append(event if event.endswith("。") else event + "。")
        if mig:
            parts.append(f"迁徙类型偏于{mig}。")
        if hall:
            parts.append(f"堂号多见「{hall}」。")
        parts.append("点击前后途经站，可继续对照每一程的谱目痕迹。")
    elif stop.get("stop_kind") == "settlement":
        title = f"{place}：祖籍 / 定居重镇"
        parts = [
            f"这是「{branch_name}」在江南的关键定居节点。",
            f"{era or '近世'}著籍{place}" + (f"（约{year}年）" if year else "") + "。",
        ]
        if event:
            parts.append(event if event.endswith("。") else event + "。")
        if next_p:
            parts.append(f"其后继续迁往{next_p}。")
        parts.append("地名或有跨馆异写，可在消歧结果中对照。")
    else:
        title = f"{place}：迁徙途经"
        parts = [
            f"第{index + 1}/{total}站。",
            f"从{prev_p or '上一站'}前往{next_p or '下一站'}的走廊上，经过{place}。",
        ]
        if era or event:
            bit = " · ".join(x for x in [era, event] if x and event != f"迁徙途经 · {place}" and event != f"南迁途经 · {place}")
            # avoid "南渡途经 · 南迁途经 · 扬州"
            if event and place and event.endswith(place):
                bit = era or "途经此地"
            if bit:
                parts.append(bit if bit.endswith("。") else bit + "。")
        if inferred:
            parts.append("此站由江南迁徙走廊推补，便于还原“一路怎么走”，仍待谱目细证。")
        if mig:
            parts.append(f"这一段气质偏于{mig}。")

    return {
        "title": title,
        "body": "".join(parts),
        "place": place,
        "kind": kind,
        "era": era,
        "year": year,
        "event": event,
        "migration_label": mig,
        "branch": branch_name,
        "hall": hall,
        "junwang": jw,
        "inferred": inferred,
        "from_place": prev_p,
        "to_place": next_p,
        "index": index,
        "total": total,
    }


def build_story(
    surname: str,
    branch: dict[str, Any],
    display_path: list[dict[str, Any]],
    origin_query: str = "",
    destination_query: str = "",
) -> dict[str, Any]:
    """Map path segments + generation timeline + share card for one lineage."""
    path = display_path or []
    if len(path) < 1:
        return {
            "generations": 0,
            "moves": 0,
            "segments": [],
            "timeline": [],
            "share": {},
            "legend": TYPE_META,
        }

    # Annotate every waypoint — full itinerary, not a single hop
    kind_label = {
        "junwang": "郡望",
        "settlement": "祖籍/定居",
        "via": "途经",
        "shanghai": "迁入",
        "destination": "迁入",
    }
    stops = []
    for i, stop in enumerate(path):
        gen = i + 1
        kind = stop.get("stop_kind") or (
            "destination"
            if i == len(path) - 1 or stop.get("place") == "上海"
            else "settlement"
        )
        enriched = {
            **stop,
            "stop_kind": kind,
            "stop_kind_label": kind_label.get(kind, "站"),
            "generation": gen,
            "generation_label": f"第{gen}站",
        }
        stops.append(enriched)

    segments = []
    timeline = []
    # Pass 1: resolve each stop's type (explicit → infer → default)
    for i, stop in enumerate(stops):
        mig = stop.get("migration_type")
        year = stop.get("year")
        try:
            year_i = int(year) if year is not None else None
        except (TypeError, ValueError):
            year_i = None
        if not mig and i > 0:
            mig = _infer_type(
                stops[i - 1].get("place") or "",
                stop.get("place") or "",
                stop.get("event") or "",
                stop.get("era") or "",
                year_i,
            )
        elif not mig:
            mig = _infer_type(
                "",
                stop.get("place") or "",
                stop.get("event") or "",
                stop.get("era") or "",
                year_i,
            )
        stop["migration_type"] = mig

    # Pass 1b: weak 推演 → previous concrete type; vias inherit hop destination
    _inherit_weak_types(stops)
    _propagate_via_types(stops)

    for i, stop in enumerate(stops):
        mig = stop.get("migration_type") or "垦殖"
        meta = TYPE_META.get(mig, TYPE_META["垦殖"])
        stop["migration_type"] = mig
        stop["migration_label"] = meta["label"]
        stop["color"] = meta["color"]

        prev = stops[i - 1] if i > 0 else None
        nxt = stops[i + 1] if i + 1 < len(stops) else None
        node_story = _node_story(surname, branch, stop, prev, nxt, i, len(stops))

        timeline_item = {
                "generation": stop["generation"],
                "generation_label": stop["generation_label"],
                "stop_kind": stop.get("stop_kind"),
                "stop_kind_label": stop.get("stop_kind_label"),
                "place": stop.get("place"),
                "place_id": stop.get("place_id"),
                "era": stop.get("era"),
                "year": stop.get("year"),
                "event": stop.get("event"),
                "migration_type": mig,
                "migration_label": meta["label"],
                "color": meta["color"],
                "lat": stop.get("lat"),
                "lng": stop.get("lng"),
                "inferred": bool(stop.get("inferred")),
                "disambiguation": resolve_place(stop.get("place") or ""),
                "place_variants": explain_place_variants(stop.get("place") or ""),
                "expanded_hint": stop.get("event") or "",
                "story": node_story,
            }
        timeline_item["context_layers"] = layers_for_stop(timeline_item)
        timeline_item["reality_profile"] = reality_profile(timeline_item["context_layers"])
        timeline.append(timeline_item)

        if i == 0:
            continue
        prev = stops[i - 1]
        evidence = _edge_evidence(surname, branch, prev, stop)
        weight = max(len(evidence), 1) + (2 if branch.get("match_score", 0) >= 3 else 0)
        try:
            lat1, lng1 = float(prev["lat"]), float(prev["lng"])
            lat2, lng2 = float(stop["lat"]), float(stop["lng"])
            dphi = math.radians(lat2 - lat1)
            dlmb = math.radians(lng2 - lng1)
            p1, p2 = math.radians(lat1), math.radians(lat2)
            hav = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
            dist_km = round(2 * 6371 * math.asin(math.sqrt(hav)), 1)
            geom = curve_geometry(lat1, lng1, lat2, lng2, steps=max(12, min(28, int(dist_km / 12))))
        except (KeyError, TypeError, ValueError):
            dist_km = None
            geom = None
        inferred = bool(stop.get("inferred")) or bool(prev.get("inferred"))
        segments.append(
            {
                "id": f"seg-{i}",
                "from": {
                    "place": prev.get("place"),
                    "lat": prev.get("lat"),
                    "lng": prev.get("lng"),
                    "year": prev.get("year"),
                    "generation": prev.get("generation"),
                    "stop_kind": prev.get("stop_kind"),
                },
                "to": {
                    "place": stop.get("place"),
                    "lat": stop.get("lat"),
                    "lng": stop.get("lng"),
                    "year": stop.get("year"),
                    "generation": stop.get("generation"),
                    "stop_kind": stop.get("stop_kind"),
                },
                "migration_type": mig,
                "migration_label": meta["label"],
                "color": meta["color"],
                "evidence_count": weight,
                "width": 3.2 if inferred else min(3.5 + weight * 0.55, 7.5),
                "opacity": 0.72 if inferred else min(0.55 + weight * 0.07, 0.95),
                "dash": inferred,
                "distance_km": dist_km,
                "geometry": geom,
                "event": stop.get("event"),
                "era": stop.get("era"),
                "evidence": evidence,
            }
        )

    origin_name = origin_query or next(
        (s.get("place") for s in path if s.get("stop_kind") == "settlement"),
        path[0].get("place") if path else "祖籍",
    )
    dest_name = destination_query or path[-1].get("place") or "迁入地"
    moves = max(len(path) - 1, 0)
    generations = len(path)
    share = {
        "title": f"{surname} · 从{origin_name}到{dest_name}",
        "subtitle": f"共 {generations} 站 · {moves} 段迁徙（含途经）",
        "branch": branch.get("name") or "",
        "hall": branch.get("hall") or "",
        "junwang": branch.get("junwang") or "",
        "path_text": " → ".join(s.get("place") or "" for s in path),
        "hook": branch.get("story") or "",
        "destination": dest_name,
        "origin": origin_name,
    }

    route_layers = {
        layer.get("id"): layer
        for item in timeline
        for layer in item.get("context_layers", [])
        if layer.get("id")
    }
    route_providers = {
        layer.get("library")
        for layer in route_layers.values()
        if layer.get("library")
    }

    return {
        "generations": generations,
        "moves": moves,
        "segments": segments,
        "timeline": timeline,
        "share": share,
        "legend": {k: {"color": v["color"], "label": v["label"]} for k, v in TYPE_META.items()},
        "branch_id": branch.get("id"),
        "branch_name": branch.get("name"),
        "source_count": len(route_layers),
        "provider_count": len(route_providers),
        "reality_profile": reality_profile(list(route_layers.values())),
    }

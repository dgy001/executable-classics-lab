from __future__ import annotations

from typing import Any

from app.data_store import load_json
from app.disambiguation import resolve_place
from app.story import build_story


def list_surnames() -> list[dict[str, Any]]:
    clans = load_json("clans.json")
    items = []
    for s in clans.get("surnames", []):
        items.append(
            {
                "surname": s["surname"],
                "pinyin": s.get("pinyin", ""),
                "junwang": s.get("junwang", []),
                "branch_count": len(s.get("branches", [])),
                "to_shanghai": sum(1 for b in s.get("branches", []) if b.get("arrived_shanghai")),
            }
        )
    return items


def list_origins(q: str | None = None, province: str | None = None) -> list[dict[str, Any]]:
    data = load_json("origins.json")
    items = list(data.get("items", []))
    if province:
        items = [x for x in items if x.get("province") == province]
    if q:
        needle = q.strip()
        filtered = []
        for x in items:
            hay = " ".join(
                [
                    x.get("name", ""),
                    x.get("modern", ""),
                    x.get("province", ""),
                    " ".join(x.get("aliases") or []),
                ]
            )
            if needle in hay:
                filtered.append(x)
        items = filtered
    return items


def origin_provinces() -> list[str]:
    items = list_origins()
    seen: list[str] = []
    for x in items:
        p = x.get("province") or ""
        if p and p not in seen:
            seen.append(p)
    return seen


def surname_profile(name: str) -> dict[str, Any] | None:
    clans = load_json("clans.json")
    for s in clans.get("surnames", []):
        if s["surname"] == name or s["surname"] in name:
            return {
                "surname": s["surname"],
                "pinyin": s.get("pinyin", ""),
                "blurb": s.get("blurb", ""),
                "junwang": s.get("junwang", []),
                "hall_names": s.get("hall_names", []),
                "branches": s.get("branches", []),
                "sources": s.get("sources", []),
            }
    return None


def _place_province(place_id: str | None) -> str:
    if not place_id:
        return ""
    places = load_json("places.json").get("canonical", {})
    node = places.get(place_id) or {}
    return node.get("province") or ""


def _score_branch(branch: dict[str, Any], origin_resolved: dict[str, Any], origin_raw: str) -> float:
    score = 0.0
    cid = origin_resolved.get("canonical_id")
    origin_province = origin_resolved.get("province") or _place_province(cid)
    origin_names = {
        _n(origin_raw),
        _n(origin_resolved.get("name") or ""),
        _n(origin_resolved.get("modern") or ""),
    }
    path = branch.get("path", [])
    for stop in path:
        place = stop.get("place", "")
        place_id = stop.get("place_id")
        if cid and place_id == cid:
            score += 3.0
        if _n(place) in origin_names or any(o and o in _n(place) for o in origin_names if o):
            score += 2.0
        aliases = stop.get("aliases") or []
        if any(_n(a) in origin_names for a in aliases):
            score += 2.5
        # same province as 祖籍: soft regional match
        if origin_province and _place_province(place_id) == origin_province and place_id != "shanghai":
            score += 0.8
    # boost if origin appears as intermediate settlement (祖籍通常不是远古郡望)
    if len(path) >= 2:
        mid = path[-2]
        if cid and mid.get("place_id") == cid:
            score += 2.0
        if any(o and o in _n(mid.get("place", "")) for o in origin_names if o):
            score += 1.5
    if path:
        first = path[0]
        if cid and first.get("place_id") == cid:
            score += 1.0
    if branch.get("arrived_shanghai"):
        score += 0.5
    return score


def _n(text: str) -> str:
    return (
        text.replace("省", "")
        .replace("市", "")
        .replace("县", "")
        .replace("府", "")
        .replace(" ", "")
        .strip()
    )


def find_roots(surname: str, origin: str, destination: str = "上海") -> dict[str, Any]:
    place = resolve_place(origin)
    dest_raw = (destination or "").strip() or "上海"
    dest = resolve_place(dest_raw)
    profile = surname_profile(surname)

    if not profile:
        return _synthesize_unknown_surname(surname, origin, place, dest, dest_raw)

    ranked = []
    for branch in profile.get("branches", []):
        score = _score_branch(branch, place, origin)
        ranked.append({**branch, "match_score": round(score, 2)})
    ranked.sort(key=lambda x: x["match_score"], reverse=True)

    top = [b for b in ranked if b["match_score"] > 0][:5]
    weak = False
    if not top:
        top = [b for b in ranked if b["match_score"] > 0][:5]
    if not top:
        top = [b for b in ranked if b.get("arrived_shanghai")][:3]
        weak = True
    if not top:
        return _synthesize_from_place(profile, origin, place, dest, dest_raw)

    if top and top[0]["match_score"] < 2.0:
        weak = True

    narrative = _build_narrative(profile["surname"], origin, place, top[0], weak, dest_raw)
    display_path = _display_path(top[0], place, origin, dest, dest_raw)
    story = build_story(profile["surname"], top[0], display_path, origin, dest_raw)

    return {
        "matched": True,
        "weak_match": weak,
        "synthesized": False,
        "surname": profile["surname"],
        "origin_query": origin,
        "origin_resolved": place,
        "destination_query": dest_raw,
        "destination_resolved": dest,
        "junwang": profile.get("junwang", []),
        "hall_names": profile.get("hall_names", []),
        "blurb": profile.get("blurb", ""),
        "branches": top,
        "narrative": narrative,
        "sankey": _branch_sankey(profile["surname"], profile.get("branches", [])[:8]),
        "map_path": display_path,
        "story": story,
        "evidence": _evidence(top),
        "message": None,
        "suggestions": {
            "surnames": [x["surname"] for x in list_surnames()],
            "nearby_origins": _nearby_origins(place),
            "destinations": _nearby_origins(dest) or ["上海", "杭州", "苏州", "南京", "宁波"],
        },
    }


def _nearby_origins(place: dict[str, Any]) -> list[str]:
    prov = place.get("province") or ""
    items = list_origins(province=prov) if prov else list_origins()
    name = place.get("name")
    return [x["name"] for x in items if x.get("name") != name][:12]


def _synthetic_branch(
    surname: str,
    origin: str,
    place: dict[str, Any],
    junwang: str = "郡望待考",
    hall: str = "堂号待考",
    dest: dict[str, Any] | None = None,
    dest_raw: str = "上海",
) -> dict[str, Any]:
    from app.corridor import apply_destination, expand_itinerary

    origin_name = place.get("name") or origin
    lat = place.get("lat")
    lng = place.get("lng")
    path: list[dict[str, Any]] = []
    if place.get("canonical_id") and place.get("canonical_id") != (dest or {}).get("canonical_id"):
        path.append(
            {
                "place": origin_name,
                "place_id": place.get("canonical_id"),
                "era": "近世祖籍",
                "year": 1800,
                "lat": lat,
                "lng": lng,
                "event": f"谱牒/口述中的祖籍地（{place.get('modern') or origin_name}）",
                "migration_type": "垦殖",
            }
        )
    else:
        path.append(
            {
                "place": origin,
                "place_id": place.get("canonical_id"),
                "era": "近世祖籍",
                "year": 1800,
                "lat": lat,
                "lng": lng,
                "event": "自由填写的祖籍；地名表暂未完全归一",
                "migration_type": "推演",
            }
        )
    path = apply_destination(path, dest, dest_raw, origin=place, origin_raw=origin)
    path = expand_itinerary(path, dest)
    dest_name = (dest or {}).get("name") or dest_raw
    return {
        "id": f"synth-{surname}-{place.get('canonical_id') or 'free'}-{ (dest or {}).get('canonical_id') or 'dest'}",
        "name": f"{origin_name}→{dest_name}推演支",
        "junwang": junwang,
        "hall": hall,
        "arrived_shanghai": (dest or {}).get("canonical_id") == "shanghai" or dest_name == "上海",
        "story": f"此路径由地名消歧与迁徙通式生成（终点：{dest_name}），供继续核对四馆谱目。",
        "path": path,
        "evidence": [
            {
                "library": "地理名词表",
                "type": "地名消歧",
                "label": f"「{origin}」→ {place.get('modern') or origin_name}",
                "uri": "",
            },
            {
                "library": "演示引擎",
                "type": "推演",
                "label": f"自由填写模式：终点「{dest_raw}」· 未命中精细支系时仍给出可续查路径",
                "uri": "",
            },
        ],
        "match_score": 0.5,
    }


def _synthesize_from_place(
    profile: dict[str, Any],
    origin: str,
    place: dict[str, Any],
    dest: dict[str, Any] | None = None,
    dest_raw: str = "上海",
) -> dict[str, Any]:
    jw = (profile.get("junwang") or ["待考"])[0]
    hall = (profile.get("hall_names") or ["待考"])[0]
    branch = _synthetic_branch(profile["surname"], origin, place, junwang=jw, hall=hall, dest=dest, dest_raw=dest_raw)
    modern = place.get("modern") or origin
    dest_name = (dest or {}).get("name") or dest_raw
    narrative = (
        f"「{profile['surname']}」氏已有演示谱系，但「{origin}」（{modern}）尚未挂上精细支系。"
        f"下面给出一条可续查的推演路径：{origin} → {dest_name}。"
        f"建议继续用四馆谱目核对该地堂号与迁徙世代。"
    )
    display_path = _display_path(branch, place, origin, dest, dest_raw)
    return {
        "matched": True,
        "weak_match": True,
        "synthesized": True,
        "surname": profile["surname"],
        "origin_query": origin,
        "origin_resolved": place,
        "destination_query": dest_raw,
        "destination_resolved": dest,
        "junwang": profile.get("junwang", []),
        "hall_names": profile.get("hall_names", []),
        "blurb": profile.get("blurb", ""),
        "branches": [branch],
        "narrative": narrative,
        "sankey": _branch_sankey(profile["surname"], profile.get("branches", [])[:8] or [branch]),
        "map_path": display_path,
        "story": build_story(profile["surname"], branch, display_path, origin, dest_raw),
        "evidence": _evidence([branch]),
        "message": None,
        "suggestions": {
            "surnames": [x["surname"] for x in list_surnames()],
            "nearby_origins": _nearby_origins(place),
        },
    }


def _synthesize_unknown_surname(
    surname: str,
    origin: str,
    place: dict[str, Any],
    dest: dict[str, Any] | None = None,
    dest_raw: str = "上海",
) -> dict[str, Any]:
    branch = _synthetic_branch(surname, origin, place, dest=dest, dest_raw=dest_raw)
    modern = place.get("modern") or origin
    dest_name = (dest or {}).get("name") or dest_raw
    known = [x["surname"] for x in list_surnames()]
    narrative = (
        f"姓氏「{surname}」暂未收入精细支系库，但不妨碍寻根。"
        f"已根据祖籍「{origin}」（规范地：{modern}）生成迁往「{dest_name}」的推演路径，"
        f"并保留跨馆地名消歧结果，便于你继续核对谱目。"
        f"当前精细示范姓氏包括：{'、'.join(known[:12])} 等。"
    )
    display_path = _display_path(branch, place, origin, dest, dest_raw)
    return {
        "matched": True,
        "weak_match": True,
        "synthesized": True,
        "surname": surname,
        "origin_query": origin,
        "origin_resolved": place,
        "destination_query": dest_raw,
        "destination_resolved": dest,
        "junwang": [],
        "hall_names": [],
        "blurb": "",
        "branches": [branch],
        "narrative": narrative,
        "sankey": _branch_sankey(surname, [branch]),
        "map_path": display_path,
        "story": build_story(surname, branch, display_path, origin, dest_raw),
        "evidence": _evidence([branch]),
        "message": None,
        "suggestions": {
            "surnames": known,
            "nearby_origins": _nearby_origins(place),
        },
    }


def _build_narrative(
    surname: str,
    origin: str,
    place: dict[str, Any],
    branch: dict[str, Any] | None,
    weak: bool,
    destination: str = "上海",
) -> str:
    modern = place.get("modern") or origin
    dest = destination or "迁入地"
    if not branch:
        return (
            f"在现有演示图谱中，尚未拼出「{surname}·{origin}→{dest}」清晰路径。"
            f"可尝试更具体的旧地名，如「吴县」「鄞县」「休宁」。"
        )
    path = " → ".join(f"{s.get('place')}（{s.get('era')}）" for s in branch.get("path", []))
    tone = "较可能对应" if not weak else "可作旁证参考"
    return (
        f"根据跨馆谱目与地名消歧，「{surname}」氏祖籍写作「{origin}」"
        f"（规范地：{modern}），终点设为「{dest}」，{tone}「{branch.get('name')}」一支。"
        f"谱系原载迁徙链条：{path}。"
        f"堂号多见「{branch.get('hall') or '—'}」，郡望系「{branch.get('junwang') or '—'}」。"
        f"{branch.get('story', '')}"
    )


def _branch_sankey(surname: str, branches: list[dict[str, Any]]) -> dict[str, Any]:
    """Build ECharts-safe sankey: node names must be globally unique, no self-loops."""
    nodes: list[dict[str, str]] = []
    links: list[dict[str, Any]] = []
    name_to_layer: dict[str, str] = {}

    layer_label = {
        "junwang": "郡望",
        "hall": "堂号",
        "origin": "祖地",
        "via": "迁经",
        "dest": "迁入",
    }

    def add_node(raw: str, layer: str) -> str | None:
        base = (raw or "").strip() or layer_label.get(layer, "未详")
        name = base
        # ECharts sankey forbids duplicate node names across the whole graph
        if name in name_to_layer and name_to_layer[name] != layer:
            name = f"{base}·{layer_label.get(layer, layer)}"
        # still colliding (same layer re-add is fine — reuse)
        if name not in name_to_layer:
            name_to_layer[name] = layer
            nodes.append({"name": name, "layer": layer})
        return name

    def add_link(source: str | None, target: str | None, value: float) -> None:
        if not source or not target or source == target:
            return
        links.append(
            {
                "source": source,
                "target": target,
                "value": max(float(value), 0.1),
                "surname": surname,
            }
        )

    for branch in branches:
        jw = add_node(branch.get("junwang") or "未详郡望", "junwang")
        hall = add_node(branch.get("hall") or "未详堂号", "hall")
        path = [s for s in (branch.get("path") or []) if (s.get("place") or "").strip()]
        if not path:
            add_link(jw, hall, 1)
            continue
        # 祖地取「入沪前一站」；仅两站时取起点
        dest_stop = path[-1]
        origin_stop = path[-2] if len(path) >= 2 else path[0]
        origin = add_node(origin_stop.get("place", "祖地"), "origin")
        dest = add_node(dest_stop.get("place", "上海"), "dest")
        weight = max(float(branch.get("match_score") or 1), 0.5)

        # Only wire 郡望→堂号 when they are real distinct labels
        if jw and hall and jw != hall:
            add_link(jw, hall, weight)
            add_link(hall, origin, weight)
        elif hall and hall != origin:
            add_link(hall, origin, weight)
        elif jw and jw != origin:
            add_link(jw, origin, weight)

        # intermediate hops between 祖地 and 上海 (rare)
        mids = path[1:-1] if len(path) > 2 else []
        # if origin is path[-2], intermediates are path[1:-2]
        if len(path) >= 3:
            mids = path[1:-2]
        prev = origin
        for stop in mids:
            mid = add_node(stop.get("place", ""), "via")
            add_link(prev, mid, weight * 0.9)
            prev = mid or prev
        add_link(prev, dest, weight)

    # Drop orphan nodes with no links
    used = {l["source"] for l in links} | {l["target"] for l in links}
    nodes = [n for n in nodes if n["name"] in used]
    return {"nodes": nodes, "links": links}


def _map_path(branch: dict[str, Any] | None) -> list[dict[str, Any]]:
    if not branch:
        return []
    points = []
    for stop in branch.get("path", []):
        points.append(
            {
                "place": stop.get("place"),
                "place_id": stop.get("place_id"),
                "era": stop.get("era"),
                "year": stop.get("year"),
                "lat": stop.get("lat"),
                "lng": stop.get("lng"),
                "event": stop.get("event"),
                "migration_type": stop.get("migration_type"),
            }
        )
    return points


def _display_path(
    branch: dict[str, Any] | None,
    place: dict[str, Any] | None = None,
    origin_raw: str = "",
    dest: dict[str, Any] | None = None,
    dest_raw: str = "上海",
) -> list[dict[str, Any]]:
    """整条迁徙站序：郡望→途经→祖籍→走廊→迁入地（默认上海，可自选）。"""
    from app.corridor import apply_destination, expand_itinerary

    full = _map_path(branch)
    if not full:
        return []
    retargeted = apply_destination(full, dest, dest_raw or "上海", origin=place, origin_raw=origin_raw)
    return expand_itinerary(retargeted, dest)


def _evidence(branches: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows = []
    for branch in branches:
        for ev in branch.get("evidence", []):
            rows.append({**ev, "branch": branch.get("name")})
    return rows

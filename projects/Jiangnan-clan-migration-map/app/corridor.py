"""Dense Jiangnan migration corridors + itinerary expansion.

Destination defaults to 上海 but can be any resolved place.
Every long hop is filled with named waypoints (not A→B chords).
"""

from __future__ import annotations

import math
from typing import Any

from app.data_store import load_json

# Origin / settlement → staging places when heading toward 上海
ENTRY_VIAS: dict[str, list[str]] = {
    "yinxian": ["ningbo", "shaoxing", "hangzhou", "haining", "jiaxing", "pinghu", "songjiang"],
    "ningbo": ["shaoxing", "hangzhou", "haining", "jiaxing", "songjiang"],
    "fenghua": ["ningbo", "shaoxing", "hangzhou", "jiaxing", "songjiang"],
    "cixi": ["ningbo", "shaoxing", "hangzhou", "jiaxing", "songjiang"],
    "shaoxing": ["hangzhou", "haining", "jiaxing", "songjiang"],
    "hangzhou": ["yuhang", "haining", "jiaxing", "songjiang"],
    "huzhou": ["deqing", "jiaxing", "songjiang"],
    "wuxing": ["huzhou", "deqing", "jiaxing", "songjiang"],
    "jiaxing": ["pinghu", "songjiang"],
    "pinghu": ["songjiang"],
    "haining": ["jiaxing", "songjiang"],
    "huizhou": ["shexian", "hangzhou", "haining", "jiaxing", "songjiang"],
    "xiuning": ["huizhou", "shexian", "hangzhou", "jiaxing", "songjiang"],
    "jixi": ["huizhou", "hangzhou", "jiaxing", "songjiang"],
    "shexian": ["huizhou", "hangzhou", "jiaxing", "songjiang"],
    "yixian": ["huizhou", "hangzhou", "jiaxing", "songjiang"],
    "wuyuan": ["huizhou", "hangzhou", "jiaxing", "songjiang"],
    "suzhou": ["kunshan", "taicang", "jiading"],
    "wuxian": ["suzhou", "kunshan", "taicang", "jiading"],
    "wujiang": ["suzhou", "kunshan", "jiading"],
    "kunshan": ["taicang", "jiading"],
    "wuxi": ["suzhou", "kunshan", "jiading"],
    "changzhou": ["wuxi", "suzhou", "kunshan", "jiading"],
    "yangzhou": ["zhenjiang", "changzhou", "wuxi", "suzhou", "kunshan", "jiading"],
    "nanjing": ["zhenjiang", "changzhou", "wuxi", "suzhou", "kunshan", "jiading"],
    "zhenjiang": ["changzhou", "wuxi", "suzhou", "kunshan", "jiading"],
    "nantong": ["taicang", "chongming", "baoshan"],
    "songjiang": [],
    "jiading": [],
    "qingpu": ["songjiang"],
    "jinshan": ["songjiang"],
    "nanhui": ["chuansha"],
    "chongming": ["baoshan"],
}

JUNWANG_VIA: dict[str, list[str]] = {
    "yingchuan": ["yangzhou", "nanjing"],
    "longxi": ["yangzhou", "nanjing"],
    "qinghe": ["yangzhou", "nanjing"],
    "taiyuan": ["yangzhou", "nanjing"],
    "runan": ["yangzhou", "nanjing"],
    "xiapi": ["yangzhou", "suzhou"],
}

# Explicit ordered corridors for long regional hops
PAIR_CORRIDORS: dict[tuple[str, str], list[str]] = {
    ("nanjing", "yinxian"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "hangzhou", "shaoxing", "ningbo"],
    ("nanjing", "ningbo"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "hangzhou", "shaoxing"],
    ("nanjing", "hangzhou"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "haining"],
    ("nanjing", "huzhou"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing"],
    ("nanjing", "shaoxing"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "hangzhou"],
    ("nanjing", "xiuning"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "hangzhou", "huizhou"],
    ("nanjing", "huizhou"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "hangzhou"],
    ("nanjing", "jixi"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "hangzhou", "huizhou"],
    ("yangzhou", "yinxian"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "hangzhou", "shaoxing", "ningbo"],
    ("yangzhou", "hangzhou"): ["zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing"],
    ("qinghe", "yinxian"): ["yangzhou", "nanjing", "zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing", "hangzhou", "shaoxing", "ningbo"],
    ("yingchuan", "huzhou"): ["yangzhou", "nanjing", "zhenjiang", "changzhou", "wuxi", "suzhou", "jiaxing"],
    ("taiyuan", "wuxian"): ["yangzhou", "nanjing", "zhenjiang", "changzhou", "wuxi"],
    ("taiyuan", "suzhou"): ["yangzhou", "nanjing", "zhenjiang", "changzhou", "wuxi"],
    ("longxi", "xiuning"): ["yangzhou", "nanjing", "hangzhou", "huizhou"],
    ("longxi", "jixi"): ["yangzhou", "nanjing", "hangzhou", "huizhou"],
    ("suzhou", "shanghai"): ["kunshan", "taicang", "jiading"],
    ("wuxian", "shanghai"): ["kunshan", "taicang", "jiading"],
    ("hangzhou", "shanghai"): ["haining", "jiaxing", "pinghu", "songjiang"],
    ("ningbo", "shanghai"): ["shaoxing", "hangzhou", "haining", "jiaxing", "songjiang"],
    ("yinxian", "shanghai"): ["ningbo", "shaoxing", "hangzhou", "haining", "jiaxing", "pinghu", "songjiang"],
    ("huzhou", "shanghai"): ["deqing", "jiaxing", "songjiang"],
    ("huizhou", "shanghai"): ["hangzhou", "haining", "jiaxing", "songjiang"],
    ("xiuning", "shanghai"): ["huizhou", "hangzhou", "jiaxing", "songjiang"],
}

GEO_HUBS = [
    "nanjing",
    "zhenjiang",
    "yangzhou",
    "changzhou",
    "wuxi",
    "jiangyin",
    "suzhou",
    "changshu",
    "kunshan",
    "taicang",
    "wujiang",
    "hangzhou",
    "yuhang",
    "huzhou",
    "deqing",
    "jiaxing",
    "haining",
    "tongxiang",
    "haiyan",
    "pinghu",
    "ningbo",
    "shaoxing",
    "huizhou",
    "shexian",
    "songjiang",
    "jiading",
    "qingpu",
    "baoshan",
    "chongming",
    "nantong",
    "yixing",
]


def _places() -> dict[str, Any]:
    return load_json("places.json").get("canonical") or {}


def _place_row(pid: str, *, era: str = "途经", event: str | None = None, mig: str = "途经") -> dict[str, Any] | None:
    """Corridor waypoint. Default type is 途经; story layer may inherit the hop's real type."""
    row = _places().get(pid)
    if not row:
        return None
    name = row.get("name") or pid
    return {
        "place": name,
        "place_id": pid,
        "lat": row.get("lat"),
        "lng": row.get("lng"),
        "era": era,
        "year": None,
        "event": event or f"迁徙途经 · {row.get('modern') or name}",
        "migration_type": mig,
        "stop_kind": "via",
        "inferred": True,
    }


def _dist_km(a: dict[str, Any], b: dict[str, Any]) -> float:
    try:
        lat1, lon1 = float(a["lat"]), float(a["lng"])
        lat2, lon2 = float(b["lat"]), float(b["lng"])
    except (KeyError, TypeError, ValueError):
        return 0.0
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    x = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * r * math.asin(math.sqrt(x))


def _pid(stop: dict[str, Any]) -> str:
    return (stop.get("place_id") or "").strip()


def _dedupe_keep_order(stops: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Dedupe by place_id, but always keep the final destination endpoint."""
    if not stops:
        return []
    last = stops[-1]
    last_key = _pid(last) or (last.get("place") or "")
    seen: set[str] = set()
    out: list[dict[str, Any]] = []
    for s in stops[:-1]:
        key = _pid(s) or (s.get("place") or "")
        if not key or key in seen:
            continue
        if last_key and key == last_key:
            continue  # drop early copies of the destination
        seen.add(key)
        out.append(s)
    out.append(last)
    return out


def _progress_t(frm: dict[str, Any], via: dict[str, Any], to: dict[str, Any]) -> float | None:
    """0..1 projection of via onto frm→to; None if invalid."""
    try:
        ax, ay = float(frm["lng"]), float(frm["lat"])
        bx, by = float(to["lng"]), float(to["lat"])
        vx, vy = float(via["lng"]), float(via["lat"])
    except (KeyError, TypeError, ValueError):
        return None
    dx, dy = bx - ax, by - ay
    denom = dx * dx + dy * dy
    if denom < 1e-9:
        return None
    return ((vx - ax) * dx + (vy - ay) * dy) / denom


def destination_stop(dest: dict[str, Any] | None, raw: str = "") -> dict[str, Any]:
    name = (dest or {}).get("name") or raw or "迁入地"
    pid = (dest or {}).get("canonical_id")
    return {
        "place": name,
        "place_id": pid,
        "era": "迁入",
        "year": (dest or {}).get("year") or 1930,
        "lat": (dest or {}).get("lat"),
        "lng": (dest or {}).get("lng"),
        "event": f"迁入 · {(dest or {}).get('modern') or name}",
        # Type left unset so story layer can infer from era/year / inherit previous hop
        "migration_type": None,
        "stop_kind": "destination",
        "inferred": False,
    }


def apply_destination(
    path: list[dict[str, Any]],
    dest: dict[str, Any] | None,
    dest_raw: str = "",
    origin: dict[str, Any] | None = None,
    origin_raw: str = "",
) -> list[dict[str, Any]]:
    """Replace path endpoint with user destination; drop old 入沪尾巴 after 祖籍站."""
    if not path:
        return [destination_stop(dest, dest_raw)]

    dest_id = (dest or {}).get("canonical_id")
    dest_name = (dest or {}).get("name") or dest_raw
    origin_id = (origin or {}).get("canonical_id")
    origin_names = {
        x
        for x in [
            origin_raw,
            (origin or {}).get("name") or "",
            (origin or {}).get("modern") or "",
        ]
        if x
    }

    for i, s in enumerate(path):
        if dest_id and _pid(s) == dest_id:
            out = [{**x} for x in path[: i + 1]]
            out[-1] = {**out[-1], "stop_kind": "destination"}
            return out
        if dest_name and (s.get("place") or "") == dest_name:
            out = [{**x} for x in path[: i + 1]]
            out[-1] = {**out[-1], "stop_kind": "destination"}
            return out

    trimmed = [{**x} for x in path]
    while trimmed:
        last = trimmed[-1]
        lid = _pid(last)
        lname = last.get("place") or ""
        if lid == "shanghai" or lname == "上海" or last.get("stop_kind") in {"destination", "shanghai"}:
            trimmed.pop()
            continue
        break

    cut = None
    for i, s in enumerate(trimmed):
        if origin_id and _pid(s) == origin_id:
            cut = i
        pname = s.get("place") or ""
        if origin_names and any(n in pname or pname in n for n in origin_names):
            cut = i
    if cut is None and len(trimmed) >= 1:
        cut = len(trimmed) - 1
    if cut is not None:
        trimmed = trimmed[: cut + 1]

    end = destination_stop(dest, dest_raw)
    if trimmed and (
        (dest_id and _pid(trimmed[-1]) == dest_id)
        or (dest_name and trimmed[-1].get("place") == dest_name)
    ):
        trimmed[-1] = {**trimmed[-1], **end, "inferred": False}
        return trimmed
    return trimmed + [end]


def _annotate_years(prev: dict[str, Any], nxt: dict[str, Any], mids: list[dict[str, Any]]) -> list[dict[str, Any]]:
    y0 = prev.get("year") or 1800
    y1 = nxt.get("year") or 1930
    try:
        y0i, y1i = int(y0), int(y1)
    except (TypeError, ValueError):
        return mids
    n = len(mids)
    out = []
    for i, row in enumerate(mids):
        r = {**row}
        r["year"] = y0i + (y1i - y0i) * (i + 1) // (n + 1)
        out.append(r)
    return out


def _pair_vias(frm: dict[str, Any], to: dict[str, Any], existing: set[str]) -> list[dict[str, Any]]:
    a, b = _pid(frm), _pid(to)
    ids = list(PAIR_CORRIDORS.get((a, b)) or [])
    if not ids and (b, a) in PAIR_CORRIDORS:
        # reverse corridor: take reverse list and keep only forward-progressing hubs
        ids = list(reversed(PAIR_CORRIDORS[(b, a)]))
    rows = []
    for vid in ids:
        if vid in existing or vid in {a, b}:
            continue
        row = _place_row(vid, era="走廊途经")
        if not row:
            continue
        t = _progress_t(frm, row, to)
        if t is not None and (t < 0.08 or t > 0.92):
            continue
        rows.append(row)
    rows.sort(key=lambda r: _dist_km(frm, r))
    return rows


def _geographic_vias(frm: dict[str, Any], to: dict[str, Any], existing: set[str], limit: int = 6) -> list[dict[str, Any]]:
    """Pick hubs that sit on the corridor between frm and to (forward progress only)."""
    direct = _dist_km(frm, to)
    if direct < 55:
        return []
    scored: list[tuple[float, dict[str, Any]]] = []
    pad = max(0.45, min(direct / 500, 1.1))
    dest_id = _pid(to)
    for hid in GEO_HUBS:
        if hid in existing or hid == _pid(frm) or hid == dest_id:
            continue
        row = _place_row(hid, era="走廊途经")
        if not row or row.get("lat") is None:
            continue
        t = _progress_t(frm, row, to)
        if t is None or t < 0.12 or t > 0.88:
            continue
        via_d = _dist_km(frm, row) + _dist_km(row, to)
        if via_d > direct * 1.16:
            continue
        try:
            lat_lo = min(float(frm["lat"]), float(to["lat"])) - pad
            lat_hi = max(float(frm["lat"]), float(to["lat"])) + pad
            lng_lo = min(float(frm["lng"]), float(to["lng"])) - pad
            lng_hi = max(float(frm["lng"]), float(to["lng"])) + pad
        except (KeyError, TypeError, ValueError):
            continue
        if not (lat_lo <= float(row["lat"]) <= lat_hi and lng_lo <= float(row["lng"]) <= lng_hi):
            continue
        d0 = _dist_km(frm, row)
        if d0 < 28:
            continue
        scored.append((d0, row))
    scored.sort(key=lambda x: x[0])
    if not scored:
        return []

    picks: list[dict[str, Any]] = []
    last_d = 0.0
    spacing = max(65.0, min(direct / (limit + 1), 120.0))
    for d0, row in scored:
        if d0 - last_d < spacing * 0.6 and picks:
            continue
        picks.append(row)
        last_d = d0
        if len(picks) >= limit:
            break
    return picks


def densify_hops(stops: list[dict[str, Any]], gap_km: float = 110.0) -> list[dict[str, Any]]:
    """Fill every long hop with named corridor waypoints."""
    if len(stops) < 2:
        return stops
    out: list[dict[str, Any]] = [stops[0]]
    for nxt in stops[1:]:
        prev = out[-1]
        existing = {_pid(s) for s in out} | {_pid(nxt)}
        mids: list[dict[str, Any]] = []
        if _dist_km(prev, nxt) >= gap_km:
            mids = _pair_vias(prev, nxt, existing)
            if not mids:
                mids = _geographic_vias(prev, nxt, existing, limit=6)
            mids = _annotate_years(prev, nxt, mids)
        out.extend(mids)
        out.append(nxt)
    return _dedupe_keep_order(out)


def expand_itinerary(path: list[dict[str, Any]], dest: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """
    Full stop list:
    郡望 → 南渡途经 → 祖籍 → 密走廊途经… → 迁入地
    """
    if not path:
        return []

    stops = []
    for i, raw in enumerate(path):
        stop = {**raw, "inferred": bool(raw.get("inferred"))}
        kind = stop.get("stop_kind")
        if not kind:
            if i == 0 and len(path) >= 3:
                kind = "junwang"
            elif raw.get("place_id") == "shanghai" or raw.get("place") == "上海":
                kind = "destination"
            elif i == len(path) - 1:
                kind = "destination"
            else:
                kind = "settlement"
        stop["stop_kind"] = kind
        stops.append(stop)

    # Seed junwang southbound vias
    if len(stops) >= 2:
        first_id = _pid(stops[0])
        extras = JUNWANG_VIA.get(first_id) or []
        dest_id = _pid(stops[-1]) if stops else ""
        if extras and _dist_km(stops[0], stops[1]) > 280:
            inserted = []
            for vid in extras:
                if vid in {_pid(s) for s in stops} or vid == dest_id:
                    continue
                row = _place_row(vid, era="南渡途经", mig="战乱")
                if row:
                    row["event"] = f"南迁途经 · {row['place']}"
                    inserted.append(row)
            if inserted:
                stops = [stops[0], *inserted, *stops[1:]]

    # Destination-specific entry vias (上海等)
    if len(stops) >= 2:
        last = stops[-1]
        origin = stops[-2]
        oid = _pid(origin)
        dest_id = _pid(last)
        existing = {_pid(s) for s in stops}
        mid: list[dict[str, Any]] = []

        if dest_id == "shanghai" or last.get("place") == "上海":
            vias_ids = list(ENTRY_VIAS.get(oid) or [])
            if not vias_ids and _dist_km(origin, last) > 60:
                vias_ids = ["songjiang"]
            for vid in vias_ids:
                if vid in existing or vid == "shanghai":
                    continue
                row = _place_row(vid, era="入迁途经")
                if row:
                    mid.append(row)
            mid = _annotate_years(origin, last, mid)
        else:
            mid = _pair_vias(origin, last, existing) or _geographic_vias(origin, last, existing, limit=5)
            mid = _annotate_years(origin, last, mid)

        if mid:
            stops = [*stops[:-1], *mid, last]

    # Second pass: densify ANY remaining long chord
    stops = densify_hops(stops, gap_km=100.0)
    return _dedupe_keep_order(stops)


def curve_geometry(
    lat1: float,
    lng1: float,
    lat2: float,
    lng2: float,
    steps: int = 18,
) -> list[list[float]]:
    """Quadratic bezier arc for map drawing (slight east/coast bias)."""
    mx = (lat1 + lat2) / 2
    my = (lng1 + lng2) / 2
    # perpendicular offset scaled by hop length
    dx, dy = lat2 - lat1, lng2 - lng1
    dist = math.hypot(dx, dy) or 0.01
    # bias toward southeast (江南运河/海岸感)
    ox, oy = -dy / dist, dx / dist
    bulge = min(max(dist * 0.18, 0.08), 0.55)
    # prefer offset that increases lng (more coastal) when possible
    if oy < 0:
        ox, oy = -ox, -oy
    cx, cy = mx + ox * bulge, my + oy * bulge
    pts = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        lat = u * u * lat1 + 2 * u * t * cx + t * t * lat2
        lng = u * u * lng1 + 2 * u * t * cy + t * t * lng2
        pts.append([round(lat, 5), round(lng, 5)])
    return pts

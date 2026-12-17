from __future__ import annotations

from typing import Any

from app.data_store import load_json
from app.root_finder import surname_profile


def build_overview_sankey(surname: str | None = None) -> dict[str, Any]:
    flows = load_json("migration_flows.json")
    if surname:
        links = [l for l in flows.get("links", []) if l.get("surname") == surname]
        node_names = {l["source"] for l in links} | {l["target"] for l in links}
        nodes = [n for n in flows.get("nodes", []) if n["name"] in node_names]
        # if surname-specific empty, derive from clan branches
        if not links:
            profile = surname_profile(surname)
            if profile:
                from app.root_finder import _branch_sankey

                return _branch_sankey(surname, profile.get("branches", [])[:6])
        return {"nodes": nodes, "links": links, "surname": surname}
    return {
        "nodes": flows.get("nodes", []),
        "links": flows.get("links", []),
        "surname": None,
        "title": "江南诸姓入沪迁徙总览",
    }


def build_timeline(surname: str | None = None, branch_id: str | None = None) -> dict[str, Any]:
    clans = load_json("clans.json")
    events: list[dict[str, Any]] = []
    for s in clans.get("surnames", []):
        if surname and s["surname"] != surname:
            continue
        for branch in s.get("branches", []):
            if branch_id and branch.get("id") != branch_id:
                continue
            for stop in branch.get("path", []):
                events.append(
                    {
                        "surname": s["surname"],
                        "branch_id": branch.get("id"),
                        "branch": branch.get("name"),
                        "year": stop.get("year"),
                        "era": stop.get("era"),
                        "place": stop.get("place"),
                        "event": stop.get("event"),
                        "lat": stop.get("lat"),
                        "lng": stop.get("lng"),
                    }
                )
    events.sort(key=lambda e: (e.get("year") is None, e.get("year") or 0))
    return {"events": events, "surname": surname, "branch_id": branch_id}

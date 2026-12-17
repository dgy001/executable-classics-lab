"""上海图书馆 SPARQL 图路径服务，带本地可核验缓存。"""

from __future__ import annotations

import hashlib
import json
import os
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import httpx

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "demo-graph.json"
CACHE_PATH = ROOT / ".cache" / "sparql-cache.json"
SPARQL_ENDPOINT = os.getenv("SHL_SPARQL_ENDPOINT", "https://data1.library.sh.cn/sparql").rstrip("/")

PERSON_GRAPH = "http://mr.library.sh.cn/graph/person"
INSTANCE_GRAPH = "http://gj.library.sh.cn/graph/instance"
ITEM_GRAPH = "http://gj.library.sh.cn/graph/item"
BASEINFO_GRAPH = "http://gj.library.sh.cn/graph/baseinfo"
CREATOR_OF = "http://www.library.sh.cn/ontology/creatorOf"
FOAF_NAME = "http://xmlns.com/foaf/0.1/name"
SHL_NAME = "http://www.library.sh.cn/ontology/name"
RDFS_LABEL = "http://www.w3.org/2000/01/rdf-schema#label"


class GraphLookupError(RuntimeError):
    """上游图谱查询失败。"""


class NoPathError(RuntimeError):
    """六跳内未发现通路。"""


def _load_demo() -> dict[str, Any]:
    return json.loads(DATA_PATH.read_text(encoding="utf-8"))


DEMO_GRAPH = _load_demo()


def _normalize_name(value: str) -> str:
    return re.sub(r"[\s·•]", "", value).lower()


def _sparql_literal(value: str) -> str:
    return json.dumps(value, ensure_ascii=False)


def _short_id(uri: str) -> str:
    return uri.rstrip("/").rsplit("/", 1)[-1][:8]


def _is_chinese(value: str) -> bool:
    return bool(re.search(r"[\u3400-\u9fff]", value))


def _best_text(values: list[str], fallback: str) -> str:
    cleaned = [value.strip() for value in values if value and value.strip()]
    if not cleaned:
        return fallback
    chinese = [value for value in cleaned if _is_chinese(value)]
    pool = chinese or cleaned
    simplified = [value for value in pool if not re.search(r"[轉體繁佚預錄輯轍典]", value)]
    return min(simplified or pool, key=lambda item: (len(item), item))


@dataclass
class SparqlClient:
    timeout: float = 28.0

    def __post_init__(self) -> None:
        self._cache: dict[str, Any] = {}
        if CACHE_PATH.exists():
            try:
                self._cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
            except (json.JSONDecodeError, OSError):
                self._cache = {}

    async def query(self, query: str, default_graph: str | None = None) -> list[dict[str, Any]]:
        cache_key = hashlib.sha256(f"{default_graph or ''}\n{query}".encode()).hexdigest()
        cached = self._cache.get(cache_key)
        if isinstance(cached, list):
            return cached

        params = {
            "query": query,
            "format": "application/sparql-results+json",
        }
        if default_graph:
            params["default-graph-uri"] = default_graph

        try:
            async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=True) as client:
                response = await client.get(
                    f"{SPARQL_ENDPOINT}/",
                    params=params,
                    headers={"Accept": "application/sparql-results+json", "User-Agent": "CivilizationMaze/0.1"},
                )
            response.raise_for_status()
            payload = response.json()
            bindings = payload.get("results", {}).get("bindings", [])
            if not isinstance(bindings, list):
                raise GraphLookupError("上游返回格式异常")
        except httpx.TimeoutException as exc:
            raise GraphLookupError(f"SPARQL 查询超过 {self.timeout:.0f} 秒") from exc
        except (httpx.HTTPError, ValueError) as exc:
            detail = str(exc).strip() or exc.__class__.__name__
            raise GraphLookupError(f"SPARQL 查询失败：{detail}") from exc

        self._cache[cache_key] = bindings
        try:
            CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
            temporary = CACHE_PATH.with_suffix(".tmp")
            temporary.write_text(json.dumps(self._cache, ensure_ascii=False), encoding="utf-8")
            temporary.replace(CACHE_PATH)
        except OSError:
            pass
        return bindings


CLIENT = SparqlClient()


def local_search(query: str) -> list[dict[str, Any]]:
    normalized = _normalize_name(query)
    matches = []
    for person in DEMO_GRAPH["people"]:
        candidates = [person["name"], *person.get("aliases", [])]
        if normalized and not any(normalized in _normalize_name(candidate) for candidate in candidates):
            continue
        matches.append(
            {
                "id": person["id"],
                "name": person["name"],
                "years": person["years"],
                "uri": person["uri"],
                "source": "cache",
            }
        )
    return matches[:8]


def _local_person(value: str) -> dict[str, Any] | None:
    normalized = _normalize_name(value)
    for person in DEMO_GRAPH["people"]:
        if any(_normalize_name(name) == normalized for name in [person["name"], *person.get("aliases", [])]):
            return person
    return None


def _local_path(start_id: str, target_id: str) -> list[str] | None:
    if start_id == target_id:
        return [start_id]
    queue: list[tuple[str, list[str]]] = [(start_id, [start_id])]
    visited = {start_id}
    while queue:
        current, path = queue.pop(0)
        for door in DEMO_GRAPH["doors"]:
            if current not in door["connects"]:
                continue
            for person_id in door["connects"]:
                if person_id == current or person_id in visited:
                    continue
                next_path = [*path, door["id"], person_id]
                if person_id == target_id:
                    return next_path
                visited.add(person_id)
                queue.append((person_id, next_path))
    return None


def cached_game(start: str, target: str) -> dict[str, Any] | None:
    start_person = _local_person(start)
    target_person = _local_person(target)
    if not start_person or not target_person:
        return None
    path = _local_path(start_person["id"], target_person["id"])
    if not path:
        return None
    steps = max(0, len(path) - 1)
    return {
        "gameId": f"cache-{hashlib.sha1(f'{start}:{target}'.encode()).hexdigest()[:10]}",
        "mode": "verified-cache",
        "start": start_person["id"],
        "target": target_person["id"],
        "shortestGraphSteps": steps,
        "maxGraphSteps": max(DEMO_GRAPH["maxGraphSteps"], steps),
        "path": path,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "graph": DEMO_GRAPH,
    }


async def live_search(name: str) -> list[dict[str, Any]]:
    literal = _sparql_literal(name.strip())
    query = f"""
SELECT DISTINCT ?person ?display WHERE {{
  VALUES ?display {{ {literal}@chs {literal}@cht {literal}@en {literal} }}
  {{
    ?person <{FOAF_NAME}> ?display .
  }} UNION {{
    ?person <{SHL_NAME}> ?nameNode .
    ?nameNode <{RDFS_LABEL}> ?display .
  }}
  FILTER(STRSTARTS(STR(?person), "http://data.library.sh.cn/entity/person/"))
}} LIMIT 12
"""
    bindings = await CLIENT.query(query, PERSON_GRAPH)
    seen: set[str] = set()
    results = []
    for row in bindings:
        uri = row.get("person", {}).get("value", "")
        if not uri or uri in seen:
            continue
        seen.add(uri)
        results.append(
            {
                "id": f"live-{_short_id(uri)}",
                "name": row.get("display", {}).get("value", name),
                "years": "年代待核",
                "uri": uri,
                "source": "live",
            }
        )
    return results


def _path_query(start_uri: str, target_uri: str, door_count: int) -> str:
    lines = [f"<{start_uri}> <{CREATOR_OF}> ?w1 ."]
    for index in range(1, door_count):
        lines.append(f"?p{index} <{CREATOR_OF}> ?w{index} .")
        lines.append(f"?p{index} <{CREATOR_OF}> ?w{index + 1} .")
    lines.append(f"<{target_uri}> <{CREATOR_OF}> ?w{door_count} .")
    for index in range(1, door_count + 1):
        lines.append(
            f'FILTER(STRSTARTS(STR(?w{index}), "http://data.library.sh.cn/gj/resource/instance/"))'
        )
    if door_count > 1:
        for left in range(1, door_count + 1):
            for right in range(left + 1, door_count + 1):
                lines.append(f"FILTER(?w{left} != ?w{right})")

    variables = [f"?w{index}" for index in range(1, door_count + 1)]
    variables += [f"?p{index}" for index in range(1, door_count)]
    return f"SELECT DISTINCT {' '.join(variables)} WHERE {{ {' '.join(lines)} }} LIMIT 8"


async def _find_live_path(start_uri: str, target_uri: str) -> tuple[list[str], list[str]]:
    for door_count in (1, 2, 3):
        bindings = await CLIENT.query(_path_query(start_uri, target_uri, door_count), PERSON_GRAPH)
        if not bindings:
            continue
        row = bindings[0]
        books = [row[f"w{index}"]["value"] for index in range(1, door_count + 1)]
        people = [start_uri]
        people += [row[f"p{index}"]["value"] for index in range(1, door_count)]
        people.append(target_uri)
        return people, books
    raise NoPathError("当前开放图谱中，未在六跳内发现由古籍实例组成的通路")


async def _people_metadata(people: list[str], requested_names: tuple[str, str]) -> list[dict[str, Any]]:
    values = " ".join(f"<{uri}>" for uri in people)
    query = f"""
SELECT DISTINCT ?person ?name ?birth ?death ?bio WHERE {{
  VALUES ?person {{ {values} }}
  OPTIONAL {{ ?person <{FOAF_NAME}> ?name }}
  OPTIONAL {{ ?person <http://www.library.sh.cn/ontology/birthday> ?birth }}
  OPTIONAL {{ ?person <http://www.library.sh.cn/ontology/deathday> ?death }}
  OPTIONAL {{ ?person <http://www.library.sh.cn/ontology/briefBiography> ?bio }}
}}
"""
    bindings = await CLIENT.query(query, PERSON_GRAPH)
    grouped: dict[str, dict[str, list[str]]] = {uri: {"name": [], "birth": [], "death": [], "bio": []} for uri in people}
    for row in bindings:
        uri = row.get("person", {}).get("value", "")
        if uri not in grouped:
            continue
        for key in ("name", "birth", "death", "bio"):
            value = row.get(key, {}).get("value")
            if value and value not in grouped[uri][key]:
                grouped[uri][key].append(value)

    results = []
    for index, uri in enumerate(people):
        fallback = requested_names[0] if index == 0 else requested_names[1] if index == len(people) - 1 else f"人物 {_short_id(uri)}"
        data = grouped[uri]
        name = _best_text(data["name"], fallback)
        birth = _best_text(data["birth"], "")
        death = _best_text(data["death"], "")
        years = f"{birth}—{death}".strip("—") or "年代待核"
        bio = _best_text(data["bio"], "由上海图书馆人名规范库实时定位的人物实体。")
        results.append(
            {
                "id": f"live-p{index}",
                "name": name,
                "aliases": [],
                "era": "在线图谱",
                "years": years,
                "roomCode": f"LIVE·{_short_id(uri).upper()}",
                "description": bio[:180],
                "uri": uri,
            }
        )
    return results


async def _book_metadata(books: list[str], people: list[dict[str, Any]]) -> list[dict[str, Any]]:
    values = " ".join(f"<{uri}>" for uri in books)
    metadata_query = f"""
SELECT DISTINCT ?book ?p ?value WHERE {{
  VALUES ?book {{ {values} }}
  ?book ?p ?value . FILTER(isLiteral(?value))
}}
"""
    item_query = f"""
SELECT DISTINCT ?book ?item ?holding ?holdingLabel ?shelf ?identifier WHERE {{
  VALUES ?book {{ {values} }}
  GRAPH <{ITEM_GRAPH}> {{
    OPTIONAL {{
      ?item <http://bibframe.org/vocab/itemOf> ?book .
      OPTIONAL {{ ?item <http://bibframe.org/vocab/heldBy> ?holding }}
      OPTIONAL {{ ?item <http://bibframe.org/vocab/shelfMark> ?shelf }}
      OPTIONAL {{ ?item <http://purl.org/dc/terms/identifier> ?identifier }}
      OPTIONAL {{ ?item <http://www.library.sh.cn/ontology/DOI> ?identifier }}
    }}
  }}
  OPTIONAL {{ GRAPH <{BASEINFO_GRAPH}> {{ ?holding <http://bibframe.org/vocab/label> ?holdingLabel }} }}
}}
"""
    metadata_rows = await CLIENT.query(metadata_query, INSTANCE_GRAPH)
    item_rows = await CLIENT.query(item_query)
    grouped: dict[str, dict[str, list[str]]] = {
        uri: {"title": [], "creator": [], "date": [], "edition": []} for uri in books
    }
    for row in metadata_rows:
        uri = row.get("book", {}).get("value", "")
        predicate = row.get("p", {}).get("value", "")
        value = row.get("value", {}).get("value", "")
        if uri not in grouped or not value:
            continue
        if predicate.endswith("title"):
            grouped[uri]["title"].append(value)
        elif predicate.endswith("creator"):
            grouped[uri]["creator"].append(value)
        elif predicate.endswith("temporalValue"):
            grouped[uri]["date"].append(value)
        elif predicate.endswith("label"):
            grouped[uri]["edition"].append(value)

    items: dict[str, dict[str, str]] = {}
    for row in item_rows:
        uri = row.get("book", {}).get("value", "")
        if not uri or uri in items:
            continue
        items[uri] = {
            "item": row.get("item", {}).get("value", ""),
            "holding": row.get("holding", {}).get("value", ""),
            "holdingLabel": row.get("holdingLabel", {}).get("value", ""),
            "shelf": row.get("shelf", {}).get("value", ""),
            "identifier": row.get("identifier", {}).get("value", ""),
        }

    doors = []
    for index, uri in enumerate(books):
        data = grouped[uri]
        item = items.get(uri, {})
        title = _best_text(data["title"], f"古籍实例 {_short_id(uri)}")
        doors.append(
            {
                "id": f"live-d{index}",
                "title": title,
                "titleTraditional": title,
                "kind": "book",
                "date": _best_text(data["date"], "年代待核"),
                "edition": _best_text(data["edition"], "上图古籍实例"),
                "creators": _best_text(data["creator"], "责任者已由图谱关系核验"),
                "note": f"这道门由实时 SPARQL 路径计算生成，连接{people[index]['name']}与{people[index + 1]['name']}。",
                "connects": [people[index]["id"], people[index + 1]["id"]],
                "evidence": {
                    "level": "item" if item.get("item") else "instance",
                    "status": "已核验馆藏单件" if item.get("item") else "已核验古籍实例与责任者",
                    "instanceUri": uri,
                    "itemUri": item.get("item") or None,
                    "holding": item.get("holdingLabel") or "上海图书馆开放数据古籍知识库",
                    "holdingUri": item.get("holding") or None,
                    "shelfMark": item.get("shelf") or "待开放",
                    "identifier": item.get("identifier") or _short_id(uri),
                    "sourceGraph": f"{INSTANCE_GRAPH} + {ITEM_GRAPH}",
                    "personGraph": PERSON_GRAPH,
                    "retrievedAt": datetime.now(timezone.utc).date().isoformat(),
                },
            }
        )
    return doors


async def live_game(start: str, target: str) -> dict[str, Any]:
    start_matches = await live_search(start)
    target_matches = await live_search(target)
    if not start_matches:
        raise GraphLookupError(f"人名规范库未定位到「{start}」")
    if not target_matches:
        raise GraphLookupError(f"人名规范库未定位到「{target}」")

    start_uri = start_matches[0]["uri"]
    target_uri = target_matches[0]["uri"]
    people_uris, books = await _find_live_path(start_uri, target_uri)
    people = await _people_metadata(people_uris, (start, target))
    doors = await _book_metadata(books, people)
    path: list[str] = [people[0]["id"]]
    for index, door in enumerate(doors):
        path.extend([door["id"], people[index + 1]["id"]])
    graph = {
        "title": "文明迷宫",
        "subtitle": "真实关系生成的可玩文明图谱",
        "source": people[0]["id"],
        "target": people[-1]["id"],
        "maxGraphSteps": 6,
        "verifiedAt": datetime.now(timezone.utc).date().isoformat(),
        "stats": DEMO_GRAPH["stats"],
        "people": people,
        "doors": doors,
    }
    return {
        "gameId": f"live-{hashlib.sha1(f'{start_uri}:{target_uri}'.encode()).hexdigest()[:10]}",
        "mode": "live-sparql",
        "start": people[0]["id"],
        "target": people[-1]["id"],
        "shortestGraphSteps": len(path) - 1,
        "maxGraphSteps": 6,
        "path": path,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "graph": graph,
    }


async def probe() -> bool:
    try:
        await CLIENT.query("SELECT * WHERE { ?s ?p ?o } LIMIT 1")
        return True
    except GraphLookupError:
        return False

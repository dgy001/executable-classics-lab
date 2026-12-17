#!/usr/bin/env python3
"""Runtime one-person story mining and 2–4 node graph matching over a fixed snapshot."""

from __future__ import annotations

import copy
import json
import math
import sqlite3
import threading
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from functools import lru_cache
from itertools import combinations
from pathlib import Path
from typing import Any, Callable, Iterable

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DB_PATH = PROJECT_ROOT.parent / "real-lives" / "data" / "raw" / "cbdb_20260822.sqlite3"
UNTOLD_EXPOSURE_CACHE = Path.home() / "Library" / "Application Support" / "MOTIF" / "untold-exposure.json"

DYNASTY_CODES = {
    "秦汉": 2,
    "汉代": 83,
    "三国": 3,
    "晋代": 82,
    "南北朝": 4,
    "隋代": 5,
    "唐代": 6,
    "五代十国": 7,
    "宋代": 15,
    "辽代": 16,
    "金代": 17,
    "元代": 18,
    "明代": 19,
    "清代": 20,
    "民国": 21,
}
DYNASTY_NAMES_BY_CODE = {code: name for name, code in DYNASTY_CODES.items()}
NODE_IDS = ("A", "B", "C", "D")

SPOUSE_KIN_CODES = (134, 135, 138, 163, 344, 345, 346, 467, 559, 585)

RELATION_DEFS: dict[str, dict[str, Any]] = {
    "老师": {
        "source": "assoc",
        "codes": (19, 20, 22, 23, 36, 37),
        "directed": True,
        "reverse_codes": (19, 22, 36),
    },
    "政敌": {
        "source": "assoc",
        "codes": (15, 16, 29, 30, 106, 107, 136, 137, 189, 190, 282, 464, 513, 514, 584, 585),
        "directed": False,
    },
    "同僚": {"source": "assoc", "codes": (197,), "directed": False},
    "同门": {"source": "assoc", "codes": (117,), "directed": False},
    "朋友": {"source": "assoc", "codes": (9, 10, 94, 120, 268, 367, 445), "directed": False},
    "恩主": {"source": "assoc", "codes": (4, 5), "directed": True, "reverse_codes": (5,)},
    "夫妻": {"source": "kin_spouse", "codes": SPOUSE_KIN_CODES, "directed": False},
    "姻亲": {"source": "kin_affinal", "directed": False},
    "兄弟": {"source": "kin_sibling", "directed": False},
}

REGION_BOXES = {
    "江南关联": (116.0, 123.0, 24.0, 34.5),
    "中原关联": (109.0, 117.5, 31.0, 37.5),
    "岭南关联": (104.0, 118.5, 18.0, 25.5),
}

SOLO_GENDERS = ("不限性别", "女性", "男性")
CAREER_PATTERNS = ("不限", "贬后再升")


@dataclass(frozen=True)
class QueryEdge:
    from_node: str
    to_node: str
    relation: str


@dataclass
class EdgeIndex:
    name: str
    directed: bool
    pairs: list[tuple[int, int]]
    adj: dict[int, set[int]]
    rev: dict[int, set[int]]
    evidence: dict[tuple[int, int], dict[str, Any]]

    def contains(self, left: int, right: int) -> bool:
        return right in self.adj.get(left, ())

    def neighbors_from(self, person_id: int) -> Iterable[int]:
        return self.adj.get(person_id, ())

    def neighbors_to(self, person_id: int) -> Iterable[int]:
        return self.rev.get(person_id, ())

    def neighbors_any(self, person_id: int) -> set[int]:
        return set(self.adj.get(person_id, ())) | set(self.rev.get(person_id, ()))

    def evidence_for(self, left: int, right: int) -> dict[str, Any] | None:
        return self.evidence.get((left, right)) or self.evidence.get((right, left))


class MotifQueryError(ValueError):
    pass


class SearchCancelled(RuntimeError):
    """The browser that owned a live search is no longer waiting for it."""


@dataclass
class SearchFlight:
    event: threading.Event
    result: dict[str, Any] | None = None
    error: BaseException | None = None


@dataclass
class SearchBudget:
    deadline: float
    max_expansions: int
    cancelled: Callable[[], bool] | None = None
    expansions: int = 0
    time_exhausted: bool = False
    expansion_exhausted: bool = False
    stage_truncations: int = 0

    def checkpoint(self, amount: int = 1, *, force: bool = False) -> bool:
        self.expansions += amount
        if self.expansions >= self.max_expansions:
            self.expansion_exhausted = True
            return False
        if force or self.expansions % 256 == 0:
            if self.cancelled is not None and self.cancelled():
                raise SearchCancelled("关系搜索页面已停止等待")
            if time.perf_counter() >= self.deadline:
                self.time_exhausted = True
                return False
        return True

    @property
    def exhausted(self) -> bool:
        return self.time_exhausted or self.expansion_exhausted


class MotifEngine:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path.resolve()
        if not self.db_path.exists():
            raise FileNotFoundError(f"CBDB snapshot not found: {self.db_path}")
        self._indexes: dict[str, EdgeIndex] = {}
        self._index_lock = threading.Lock()
        self._search_lock = threading.Lock()
        self._search_gate = threading.Semaphore(1)
        self._search_flights: dict[str, SearchFlight] = {}
        self._search_cache: dict[str, dict[str, Any]] = {}
        with self.connect() as db:
            self.people_count = int(db.execute("SELECT COUNT(*) FROM BIOG_MAIN").fetchone()[0])
            self.association_count = int(db.execute("SELECT COUNT(*) FROM ASSOC_DATA").fetchone()[0])
            self.kinship_count = int(db.execute("SELECT COUNT(*) FROM KIN_DATA").fetchone()[0])
        # Nine compact relationship indexes take well under a second on the
        # competition snapshot. Loading them once prevents concurrent searches
        # from repeating SQLite scans while holding the index lock.
        for relation in RELATION_DEFS:
            self.get_index(relation)

    def connect(self) -> sqlite3.Connection:
        db = sqlite3.connect(f"file:{self.db_path}?mode=ro", uri=True, timeout=20)
        db.execute("PRAGMA query_only=ON")
        return db

    @lru_cache(maxsize=8)
    def allowed_people(self, dynasty: str) -> frozenset[int] | None:
        if dynasty in ("不限时代", "不限"):
            return None
        dynasty_code = DYNASTY_CODES.get(dynasty)
        if dynasty_code is None:
            raise MotifQueryError(f"unsupported dynasty: {dynasty}")
        with self.connect() as db:
            return frozenset(row[0] for row in db.execute("SELECT c_personid FROM BIOG_MAIN WHERE c_dy=?", (dynasty_code,)))

    def get_index(self, relation: str) -> EdgeIndex:
        if relation not in RELATION_DEFS:
            raise MotifQueryError(f"unsupported relation: {relation}")
        cached = self._indexes.get(relation)
        if cached is not None:
            return cached
        with self._index_lock:
            cached = self._indexes.get(relation)
            if cached is not None:
                return cached
            index = self._load_index(relation, RELATION_DEFS[relation])
            self._indexes[relation] = index
            return index

    def _load_index(self, name: str, definition: dict[str, Any]) -> EdgeIndex:
        source = definition["source"]
        directed = bool(definition.get("directed"))
        rows: Iterable[tuple[Any, ...]]
        with self.connect() as db:
            if source == "assoc":
                codes = tuple(definition["codes"])
                placeholders = ",".join("?" for _ in codes)
                rows = list(
                    db.execute(
                        f"""
                        SELECT a.c_personid, a.c_assoc_id, a.c_assoc_code,
                               c.c_assoc_desc_chn, a.c_source, a.c_pages,
                               a.c_assoc_first_year,
                               COALESCE(t.c_title_chn, '未知')
                        FROM ASSOC_DATA a
                        JOIN ASSOC_CODES c USING(c_assoc_code)
                        LEFT JOIN TEXT_CODES t ON t.c_textid=a.c_source
                        WHERE a.c_assoc_code IN ({placeholders})
                          AND a.c_personid > 0 AND a.c_assoc_id > 0
                        ORDER BY (a.c_source > 0) DESC
                        """,
                        codes,
                    )
                )
            elif source == "kin_spouse":
                codes = tuple(definition["codes"])
                placeholders = ",".join("?" for _ in codes)
                rows = list(
                    db.execute(
                        f"""
                        SELECT k.c_personid, k.c_kin_id, k.c_kin_code,
                               c.c_kinrel_chn, k.c_source, k.c_pages, NULL,
                               COALESCE(t.c_title_chn, '未知')
                        FROM KIN_DATA k
                        JOIN KINSHIP_CODES c ON c.c_kincode=k.c_kin_code
                        LEFT JOIN TEXT_CODES t ON t.c_textid=k.c_source
                        WHERE k.c_kin_code IN ({placeholders})
                          AND k.c_personid > 0 AND k.c_kin_id > 0
                        ORDER BY (k.c_source > 0) DESC
                        """,
                        codes,
                    )
                )
            elif source == "kin_affinal":
                rows = list(
                    db.execute(
                        """
                        SELECT k.c_personid, k.c_kin_id, k.c_kin_code,
                               c.c_kinrel_chn, k.c_source, k.c_pages, NULL,
                               COALESCE(t.c_title_chn, '未知')
                        FROM KIN_DATA k
                        JOIN KINSHIP_CODES c ON c.c_kincode=k.c_kin_code
                        LEFT JOIN TEXT_CODES t ON t.c_textid=k.c_source
                        WHERE c.c_marstep > 0
                          AND NOT (c.c_upstep=0 AND c.c_dwnstep=0 AND c.c_colstep=0)
                          AND k.c_personid > 0 AND k.c_kin_id > 0
                        ORDER BY (k.c_source > 0) DESC
                        """
                    )
                )
            else:
                rows = list(
                    db.execute(
                        """
                        SELECT k.c_personid, k.c_kin_id, k.c_kin_code,
                               c.c_kinrel_chn, k.c_source, k.c_pages, NULL,
                               COALESCE(t.c_title_chn, '未知')
                        FROM KIN_DATA k
                        JOIN KINSHIP_CODES c ON c.c_kincode=k.c_kin_code
                        LEFT JOIN TEXT_CODES t ON t.c_textid=k.c_source
                        WHERE c.c_kinrel_simplified IN ('B','Z')
                          AND c.c_upstep=0 AND c.c_dwnstep=0
                          AND c.c_marstep=0 AND c.c_colstep=1
                          AND k.c_personid > 0 AND k.c_kin_id > 0
                        ORDER BY (k.c_source > 0) DESC
                        """
                    )
                )

        adj: dict[int, set[int]] = {}
        rev: dict[int, set[int]] = {}
        evidence: dict[tuple[int, int], dict[str, Any]] = {}
        seen_pairs: set[tuple[int, int]] = set()
        pairs: list[tuple[int, int]] = []
        reverse_codes = set(definition.get("reverse_codes", ()))

        for row in rows:
            subject_id, object_id, code = int(row[0]), int(row[1]), int(row[2])
            if subject_id == object_id:
                continue
            if directed and code in reverse_codes:
                left, right = object_id, subject_id
            else:
                left, right = subject_id, object_id
            item = {
                "table": "ASSOC_DATA" if source == "assoc" else "KIN_DATA",
                "subjectId": subject_id,
                "objectId": object_id,
                "code": code,
                "rawRelation": row[3] or name,
                "sourceId": int(row[4] or 0),
                "sourceTitle": row[7] or "未知",
                "pages": row[5] or "—",
                "year": int(row[6]) if row[6] and int(row[6]) > 0 else None,
            }
            orientations = [(left, right)] if directed else [(left, right), (right, left)]
            for oriented in orientations:
                u, v = oriented
                adj.setdefault(u, set()).add(v)
                rev.setdefault(v, set()).add(u)
                evidence.setdefault(oriented, item)
                if oriented not in seen_pairs:
                    seen_pairs.add(oriented)
                    pairs.append(oriented)

        return EdgeIndex(name=name, directed=directed, pairs=pairs, adj=adj, rev=rev, evidence=evidence)

    def validate_request(self, request: dict[str, Any]) -> tuple[list[QueryEdge], str, str, int]:
        raw_edges = request.get("edges")
        if not isinstance(raw_edges, list) or not raw_edges:
            raise MotifQueryError("至少需要一条人物关系")
        if len(raw_edges) > 6:
            raise MotifQueryError("二至四人结构最多支持六条关系")
        edges: list[QueryEdge] = []
        nodes: set[str] = set()
        pair_keys: set[tuple[str, str]] = set()
        for raw in raw_edges:
            from_node = str(raw.get("from", ""))
            to_node = str(raw.get("to", ""))
            relation = str(raw.get("relation", ""))
            if from_node not in NODE_IDS or to_node not in NODE_IDS or from_node == to_node:
                raise MotifQueryError("每条关系必须连接两个不同人物")
            if relation not in RELATION_DEFS:
                raise MotifQueryError(f"暂不支持“{relation}”关系")
            pair_key = tuple(sorted((from_node, to_node)))
            if pair_key in pair_keys:
                raise MotifQueryError("同一对人物之间不能重复画关系")
            pair_keys.add(pair_key)
            nodes.update((from_node, to_node))
            edges.append(QueryEdge(from_node, to_node, relation))
        if not 2 <= len(nodes) <= 4:
            raise MotifQueryError("查询结构必须包含二至四位人物")

        dynasty = str(request.get("dynasty", "不限时代"))
        if dynasty not in (*DYNASTY_CODES.keys(), "不限时代", "不限"):
            raise MotifQueryError(f"暂不支持“{dynasty}”时代筛选")
        region = str(request.get("region", "不限地点"))
        if region not in (*REGION_BOXES.keys(), "不限地点", "不限"):
            raise MotifQueryError(f"暂不支持“{region}”地点筛选")
        try:
            age_span = int(request.get("ageSpan", 999))
        except (TypeError, ValueError) as exc:
            raise MotifQueryError("年龄跨度必须是整数") from exc
        if age_span not in (30, 40, 60, 999):
            raise MotifQueryError("年龄跨度只能选择三十年、四十年、六十年或不限")
        return edges, dynasty, region, age_span

    @staticmethod
    def _spread_pairs(pairs: list[tuple[int, int]]) -> Iterable[tuple[int, int]]:
        """Visit the full snapshot early instead of consuming one DB-era block first."""
        if len(pairs) < 256:
            yield from pairs
            return
        stride = min(64, len(pairs))
        for offset in range(stride):
            for position in range(offset, len(pairs), stride):
                yield pairs[position]

    def solve_exact(
        self,
        edges: list[QueryEdge],
        allowed: frozenset[int] | None,
        limit: int,
        budget: SearchBudget | None = None,
        max_steps: int = 300_000,
    ) -> list[dict[str, int]]:
        """Constraint-first subgraph matching with an explicit exploration budget."""
        if budget is None:
            budget = SearchBudget(time.perf_counter() + 6.0, max_steps)
        indexes = {edge.relation: self.get_index(edge.relation) for edge in edges}
        node_order = sorted({node for edge in edges for node in (edge.from_node, edge.to_node)})
        results: list[dict[str, int]] = []
        assignments: dict[str, int] = {}
        used: set[int] = set()
        local_steps = 0

        def allowed_person(person_id: int) -> bool:
            return allowed is None or person_id in allowed

        def consistent() -> bool:
            for query_edge in edges:
                left = assignments.get(query_edge.from_node)
                right = assignments.get(query_edge.to_node)
                if left is not None and right is not None and not indexes[query_edge.relation].contains(left, right):
                    return False
            return True

        def next_edge() -> QueryEdge | None:
            candidates: list[tuple[int, int, QueryEdge]] = []
            for query_edge in edges:
                left = assignments.get(query_edge.from_node)
                right = assignments.get(query_edge.to_node)
                if left is not None and right is not None:
                    continue
                index = indexes[query_edge.relation]
                if left is not None:
                    candidates.append((0, len(index.adj.get(left, ())), query_edge))
                elif right is not None:
                    candidates.append((0, len(index.rev.get(right, ())), query_edge))
                else:
                    candidates.append((1, len(index.pairs), query_edge))
            return min(candidates, key=lambda item: (item[0], item[1]))[2] if candidates else None

        def take_step() -> bool:
            nonlocal local_steps
            local_steps += 1
            return local_steps <= max_steps and budget.checkpoint()

        def recurse() -> None:
            if len(results) >= limit or budget.exhausted or local_steps >= max_steps:
                return
            edge = next_edge()
            if edge is None:
                if len(assignments) == len(node_order):
                    results.append(dict(assignments))
                return
            index = indexes[edge.relation]
            left = assignments.get(edge.from_node)
            right = assignments.get(edge.to_node)

            if left is not None:
                for person_id in index.neighbors_from(left):
                    if not take_step():
                        return
                    if person_id in used or not allowed_person(person_id):
                        continue
                    assignments[edge.to_node] = person_id
                    used.add(person_id)
                    if consistent():
                        recurse()
                    used.remove(person_id)
                    assignments.pop(edge.to_node, None)
                    if len(results) >= limit or budget.exhausted or local_steps >= max_steps:
                        return
                return

            if right is not None:
                for person_id in index.neighbors_to(right):
                    if not take_step():
                        return
                    if person_id in used or not allowed_person(person_id):
                        continue
                    assignments[edge.from_node] = person_id
                    used.add(person_id)
                    if consistent():
                        recurse()
                    used.remove(person_id)
                    assignments.pop(edge.from_node, None)
                    if len(results) >= limit or budget.exhausted or local_steps >= max_steps:
                        return
                return

            pair_source = self._spread_pairs(index.pairs) if allowed is None else iter(index.pairs)
            for left_id, right_id in pair_source:
                if not take_step():
                    return
                if left_id in used or right_id in used or left_id == right_id:
                    continue
                if not allowed_person(left_id) or not allowed_person(right_id):
                    continue
                assignments[edge.from_node] = left_id
                assignments[edge.to_node] = right_id
                used.update((left_id, right_id))
                if consistent():
                    recurse()
                used.remove(left_id)
                used.remove(right_id)
                assignments.pop(edge.from_node, None)
                assignments.pop(edge.to_node, None)
                if len(results) >= limit or budget.exhausted or local_steps >= max_steps:
                    return

        budget.checkpoint(0, force=True)
        recurse()
        if local_steps >= max_steps and len(results) < limit:
            budget.stage_truncations += 1
        return results

    @lru_cache(maxsize=50_000)
    def _alternative_between(self, left: int, right: int, requested: str) -> tuple[str, dict[str, Any]] | None:
        for relation in RELATION_DEFS:
            if relation == requested:
                continue
            index = self.get_index(relation)
            if index.contains(left, right) or index.contains(right, left):
                evidence = index.evidence_for(left, right)
                if evidence:
                    return relation, evidence
        return None

    @lru_cache(maxsize=20_000)
    def _any_neighbors(self, person_id: int) -> tuple[tuple[int, str, dict[str, Any]], ...]:
        output: list[tuple[int, str, dict[str, Any]]] = []
        seen: set[int] = set()
        for relation in RELATION_DEFS:
            index = self.get_index(relation)
            for neighbor in index.neighbors_any(person_id):
                if neighbor in seen:
                    continue
                evidence = index.evidence_for(person_id, neighbor)
                if evidence:
                    seen.add(neighbor)
                    output.append((neighbor, relation, evidence))
        return tuple(output)

    def solve_near(
        self,
        edges: list[QueryEdge],
        allowed: frozenset[int] | None,
        existing_keys: set[tuple[int, ...]],
        node_order: list[str],
        limit: int,
        budget: SearchBudget | None = None,
    ) -> list[tuple[dict[str, int], int, str, dict[str, Any]]]:
        if budget is None:
            budget = SearchBudget(time.perf_counter() + 6.0, 500_000)
        output: list[tuple[dict[str, int], int, str, dict[str, Any]]] = []
        per_edge_limit = max(30, math.ceil(limit / len(edges)))
        for relaxed_index, relaxed in enumerate(edges):
            if budget.exhausted or not budget.checkpoint(0, force=True):
                break
            edge_output_start = len(output)
            remaining = [edge for index, edge in enumerate(edges) if index != relaxed_index]
            if not remaining:
                continue
            base_assignments = self.solve_exact(
                remaining,
                allowed,
                min(240, limit * 30),
                budget,
                max_steps=90_000,
            )
            for assignment in base_assignments:
                if len(output) - edge_output_start >= per_edge_limit:
                    break
                if budget.exhausted or not budget.checkpoint():
                    return output
                left = assignment.get(relaxed.from_node)
                right = assignment.get(relaxed.to_node)
                candidates: list[tuple[dict[str, int], str, dict[str, Any]]] = []
                if left is not None and right is not None:
                    alternative = self._alternative_between(left, right, relaxed.relation)
                    if alternative:
                        candidates.append((assignment, alternative[0], alternative[1]))
                elif left is not None or right is not None:
                    known = left if left is not None else right
                    missing_node = relaxed.to_node if left is not None else relaxed.from_node
                    assert known is not None
                    used = set(assignment.values())
                    for relation in RELATION_DEFS:
                        if relation == relaxed.relation:
                            continue
                        index = self.get_index(relation)
                        for person_id in index.neighbors_any(known):
                            if not budget.checkpoint():
                                return output
                            if person_id in used or (allowed is not None and person_id not in allowed):
                                continue
                            expanded = dict(assignment)
                            expanded[missing_node] = person_id
                            evidence = index.evidence_for(known, person_id)
                            if evidence:
                                candidates.append((expanded, relation, evidence))
                            if len(candidates) >= 60:
                                break
                        if len(candidates) >= 60:
                            break
                for expanded, actual_relation, evidence in candidates:
                    if any(node not in expanded for node in node_order):
                        continue
                    key = tuple(expanded[node] for node in node_order)
                    if key in existing_keys:
                        continue
                    existing_keys.add(key)
                    output.append((expanded, relaxed_index, actual_relation, evidence))
                    if len(output) >= limit:
                        return output
                    if len(output) - edge_output_start >= per_edge_limit:
                        break
        return output

    def _expand_missing_nodes(
        self,
        assignment: dict[str, int],
        edges: list[QueryEdge],
        allowed: frozenset[int] | None,
        node_order: list[str],
        limit: int,
        budget: SearchBudget | None = None,
    ) -> list[dict[str, int]]:
        if budget is None:
            budget = SearchBudget(time.perf_counter() + 6.0, 200_000)
        output: list[dict[str, int]] = []

        def recurse(current: dict[str, int]) -> None:
            if len(output) >= limit or budget.exhausted:
                return
            missing_nodes = [node for node in node_order if node not in current]
            if not missing_nodes:
                output.append(dict(current))
                return
            used = set(current.values())
            frontier = [
                edge
                for edge in edges
                if (edge.from_node in current) != (edge.to_node in current)
            ]
            if frontier:
                edge = frontier[0]
                known_node = edge.from_node if edge.from_node in current else edge.to_node
                missing_node = edge.to_node if known_node == edge.from_node else edge.from_node
                known_person = current[known_node]
                for person_id, _, _ in self._any_neighbors(known_person)[:80]:
                    if not budget.checkpoint():
                        return
                    if person_id in used or (allowed is not None and person_id not in allowed):
                        continue
                    current[missing_node] = person_id
                    recurse(current)
                    current.pop(missing_node, None)
                    if len(output) >= limit:
                        return
                return

            disconnected = next(
                edge
                for edge in edges
                if edge.from_node not in current and edge.to_node not in current
            )
            candidate_indexes = [self.get_index(disconnected.relation)] + [
                self.get_index(relation)
                for relation in RELATION_DEFS
                if relation != disconnected.relation
            ]
            pair_count = 0
            for index in candidate_indexes:
                for left, right in index.pairs:
                    if not budget.checkpoint():
                        return
                    if left in used or right in used:
                        continue
                    if allowed is not None and (left not in allowed or right not in allowed):
                        continue
                    current[disconnected.from_node] = left
                    current[disconnected.to_node] = right
                    recurse(current)
                    current.pop(disconnected.from_node, None)
                    current.pop(disconnected.to_node, None)
                    pair_count += 1
                    if len(output) >= limit or pair_count >= 80:
                        return

        recurse(dict(assignment))
        return output

    def solve_partial(
        self,
        edges: list[QueryEdge],
        allowed: frozenset[int] | None,
        existing_keys: set[tuple[int, ...]],
        node_order: list[str],
        limit: int,
        budget: SearchBudget | None = None,
    ) -> list[tuple[dict[str, int], tuple[int, ...]]]:
        """Find the strongest multi-edge partial matches before returning zero results."""
        if len(edges) < 2:
            return []
        if budget is None:
            budget = SearchBudget(time.perf_counter() + 6.0, 600_000)
        output: list[tuple[dict[str, int], tuple[int, ...]]] = []
        minimum_exact = max(1, (len(edges) + 1) // 2)
        for exact_size in range(len(edges) - 1, minimum_exact - 1, -1):
            for exact_indices in combinations(range(len(edges)), exact_size):
                if budget.exhausted or not budget.checkpoint(0, force=True):
                    return output
                subset = [edges[index] for index in exact_indices]
                base_assignments = self.solve_exact(subset, allowed, limit=120, budget=budget, max_steps=60_000)
                for base in base_assignments:
                    if budget.exhausted or not budget.checkpoint():
                        return output
                    expanded_assignments = self._expand_missing_nodes(
                        base,
                        edges,
                        allowed,
                        node_order,
                        limit=30,
                        budget=budget,
                    )
                    for assignment in expanded_assignments:
                        key = tuple(assignment[node] for node in node_order)
                        if key in existing_keys:
                            continue
                        relaxed_indices = tuple(
                            index
                            for index, edge in enumerate(edges)
                            if not self.get_index(edge.relation).contains(
                                assignment[edge.from_node], assignment[edge.to_node]
                            )
                        )
                        exact_count = len(edges) - len(relaxed_indices)
                        if not relaxed_indices or exact_count < minimum_exact:
                            continue
                        existing_keys.add(key)
                        output.append((assignment, relaxed_indices))
                        if len(output) >= limit:
                            return output
            if output:
                return output
        return output

    def people_metadata(self, person_ids: set[int]) -> dict[int, dict[str, Any]]:
        if not person_ids:
            return {}
        output: dict[int, dict[str, Any]] = {}
        ids = sorted(person_ids)
        with self.connect() as db:
            for start in range(0, len(ids), 800):
                chunk = ids[start : start + 800]
                placeholders = ",".join("?" for _ in chunk)
                rows = db.execute(
                    f"""
                    SELECT b.c_personid, COALESCE(b.c_name_chn, '未名'),
                           b.c_birthyear, b.c_deathyear, b.c_index_year,
                           COALESCE(a.c_name_chn, '地点未著录'), a.x_coord, a.y_coord,
                           b.c_dy, d.c_dynasty_chn
                    FROM BIOG_MAIN b
                    LEFT JOIN ADDR_CODES a ON a.c_addr_id=b.c_index_addr_id
                    LEFT JOIN DYNASTIES d ON d.c_dy=b.c_dy
                    WHERE b.c_personid IN ({placeholders})
                    """,
                    chunk,
                )
                for row in rows:
                    output[int(row[0])] = {
                        "id": int(row[0]),
                        "name": row[1],
                        "birth": int(row[2]) if row[2] and int(row[2]) > 0 else None,
                        "death": int(row[3]) if row[3] and int(row[3]) > 0 else None,
                        "indexYear": int(row[4]) if row[4] and int(row[4]) > 0 else None,
                        "origin": row[5],
                        "x": float(row[6]) if row[6] is not None else None,
                        "y": float(row[7]) if row[7] is not None else None,
                        "dynasty": DYNASTY_NAMES_BY_CODE.get(int(row[8] or 0), row[9] or "时代未详"),
                        "url": f"https://cbdb.fas.harvard.edu/cbdbapi/person.php?id={row[0]}",
                    }
        return output

    @staticmethod
    def _location_score(people: list[dict[str, Any]], region: str) -> tuple[float, int]:
        if region in ("不限地点", "不限"):
            return 1.0, len(people)
        box = REGION_BOXES[region]
        matches = 0
        known = 0
        for person in people:
            x, y = person.get("x"), person.get("y")
            if x is None or y is None:
                continue
            known += 1
            if box[0] <= x <= box[1] and box[2] <= y <= box[3]:
                matches += 1
        if known == 0:
            return 0.35, 0
        return matches / len(people), matches

    def _build_result(
        self,
        assignment: dict[str, int],
        edges: list[QueryEdge],
        metadata: dict[int, dict[str, Any]],
        region: str,
        age_limit: int,
        relaxed_index: int | None = None,
        alternate_relation: str | None = None,
        alternate_evidence: dict[str, Any] | None = None,
        relaxed_edges: dict[int, tuple[str, dict[str, Any] | None]] | None = None,
    ) -> dict[str, Any] | None:
        node_order = sorted(assignment)
        people = []
        for node in node_order:
            person = dict(metadata[assignment[node]])
            person.pop("x", None)
            person.pop("y", None)
            person["node"] = node
            people.append(person)

        raw_people = [metadata[assignment[node]] for node in node_order]
        years = [person.get("birth") or person.get("indexYear") for person in raw_people]
        known_years = [int(year) for year in years if year is not None]
        age_span = max(known_years) - min(known_years) if len(known_years) >= 2 else None
        if age_limit < 999 and age_span is not None and len(known_years) == len(raw_people) and age_span > age_limit:
            return None
        location_ratio, location_matches = self._location_score(raw_people, region)
        if region not in ("不限地点", "不限") and location_matches == 0 and all(person.get("x") is not None for person in raw_people):
            return None
        age_score = 1.0 if age_limit == 999 or (age_span is not None and age_span <= age_limit) else 0.4
        relaxed_map = dict(relaxed_edges or {})
        if relaxed_index is not None:
            relaxed_map[relaxed_index] = (alternate_relation or "其他关系", alternate_evidence)
        if not relaxed_map:
            score = round(88 + location_ratio * 6 + age_score * 6)
        else:
            exact_count = len(edges) - len(relaxed_map)
            substituted_count = sum(1 for _, evidence in relaxed_map.values() if evidence is not None)
            structural_score = (exact_count + substituted_count * 0.45) / len(edges)
            score = round(structural_score * 90 + location_ratio * 5 + age_score * 5)
        score = min(99 if not relaxed_map else 94, score)

        result_edges = []
        for index, edge in enumerate(edges):
            left = assignment[edge.from_node]
            right = assignment[edge.to_node]
            if index in relaxed_map:
                actual_relation, evidence = relaxed_map[index]
                status = "near"
                actual = actual_relation
                if evidence is None:
                    evidence = {
                        "table": "—",
                        "subjectId": left,
                        "objectId": right,
                        "code": 0,
                        "rawRelation": "未发现可对应关系",
                        "sourceId": 0,
                        "sourceTitle": "当前资料快照未记录",
                        "pages": "—",
                        "year": None,
                    }
            else:
                evidence = self.get_index(edge.relation).evidence_for(left, right)
                status = "exact"
                actual = edge.relation
            if evidence is None:
                return None
            result_edges.append(
                {
                    "from": edge.from_node,
                    "to": edge.to_node,
                    "requested": edge.relation,
                    "status": status,
                    "actual": actual,
                    "evidence": evidence,
                }
            )

        names = " · ".join(person["name"] for person in people)
        exact_count = len(edges) - len(relaxed_map)
        substituted_count = sum(1 for _, evidence in relaxed_map.values() if evidence is not None)
        missing_count = len(relaxed_map) - substituted_count
        if not relaxed_map:
            note = f"{len(edges)} 条查询关系全部在历代人物结构化记录中命中。"
        else:
            note = (
                f"{exact_count} 条关系完全命中，{substituted_count} 条由其他真实关系替代，"
                f"{missing_count} 条在当前快照中未记录；相似度按逐边图编辑距离计算。"
            )
        return {
            "id": "-".join(str(assignment[node]) for node in node_order),
            "score": score,
            "title": names,
            "note": note,
            "people": people,
            "ageSpan": age_span,
            "locationMatches": location_matches,
            "edges": result_edges,
        }

    @staticmethod
    def _served_search_copy(
        result: dict[str, Any],
        started: float,
        *,
        cache_hit: bool,
        coalesced: bool,
    ) -> dict[str, Any]:
        served = copy.deepcopy(result)
        original_ms = int(served["stats"].get("computedElapsedMs") or served["stats"].get("elapsedMs") or 0)
        served["stats"]["computedElapsedMs"] = original_ms
        served["stats"]["elapsedMs"] = round((time.perf_counter() - started) * 1000)
        served["stats"]["cacheHit"] = cache_hit
        served["stats"]["coalesced"] = coalesced
        return served

    def search(
        self,
        request: dict[str, Any],
        result_limit: int = 5,
        cancelled: Callable[[], bool] | None = None,
    ) -> dict[str, Any]:
        """Cache identical searches, merge concurrent requests, and serialize CPU work."""
        started = time.perf_counter()
        edges, dynasty, region, age_span = self.validate_request(request)
        normalized_request = {
            "edges": [
                {"from": edge.from_node, "to": edge.to_node, "relation": edge.relation}
                for edge in edges
            ],
            "dynasty": dynasty,
            "region": region,
            "ageSpan": age_span,
        }
        search_key = json.dumps(
            {"request": normalized_request, "limit": result_limit},
            ensure_ascii=False,
            sort_keys=True,
            separators=(",", ":"),
        )

        with self._search_lock:
            cached = self._search_cache.get(search_key)
            if cached is not None:
                return self._served_search_copy(cached, started, cache_hit=True, coalesced=False)
            flight = self._search_flights.get(search_key)
            owner = flight is None
            if flight is None:
                flight = SearchFlight(threading.Event())
                self._search_flights[search_key] = flight

        if not owner:
            while not flight.event.wait(0.05):
                if cancelled is not None and cancelled():
                    raise SearchCancelled("关系搜索页面已停止等待")
            if flight.error is not None:
                if isinstance(flight.error, SearchCancelled) and not (cancelled is not None and cancelled()):
                    return self.search(normalized_request, result_limit, cancelled)
                raise flight.error
            assert flight.result is not None
            return self._served_search_copy(flight.result, started, cache_hit=False, coalesced=True)

        acquired = False
        result: dict[str, Any] | None = None
        error: BaseException | None = None
        try:
            while not self._search_gate.acquire(timeout=0.05):
                if cancelled is not None and cancelled():
                    raise SearchCancelled("关系搜索页面已停止等待")
            acquired = True
            if cancelled is not None and cancelled():
                raise SearchCancelled("关系搜索页面已停止等待")
            result = self._search_uncached(normalized_request, result_limit, cancelled)
            return result
        except BaseException as exc:
            error = exc
            raise
        finally:
            if acquired:
                self._search_gate.release()
            with self._search_lock:
                current = self._search_flights.get(search_key)
                if current is flight:
                    if result is not None:
                        if len(self._search_cache) >= 64:
                            self._search_cache.pop(next(iter(self._search_cache)))
                        self._search_cache[search_key] = copy.deepcopy(result)
                        flight.result = copy.deepcopy(result)
                    else:
                        flight.error = error or RuntimeError("关系搜索未返回结果")
                    self._search_flights.pop(search_key, None)
                    flight.event.set()

    def _search_uncached(
        self,
        request: dict[str, Any],
        result_limit: int,
        cancelled: Callable[[], bool] | None,
    ) -> dict[str, Any]:
        started = time.perf_counter()
        edges, dynasty, region, age_span = self.validate_request(request)
        budget = SearchBudget(started + 6.0, 1_200_000, cancelled)
        budget.checkpoint(0, force=True)
        allowed = self.allowed_people(dynasty)
        dynasty_people = self.people_count if allowed is None else len(allowed)
        node_order = sorted({node for edge in edges for node in (edge.from_node, edge.to_node)})

        exact_limit = 2500
        exact_assignments = self.solve_exact(
            edges,
            allowed,
            limit=exact_limit,
            budget=budget,
            max_steps=320_000,
        )
        truncated_exact_search = (
            len(exact_assignments) >= exact_limit
            or budget.exhausted
            or budget.stage_truncations > 0
        )
        exact_keys = {tuple(assignment[node] for node in node_order) for assignment in exact_assignments}
        near_matches: list[tuple[dict[str, int], int, str, dict[str, Any]]] = []
        if len(exact_assignments) < 120 and not budget.exhausted:
            near_matches = self.solve_near(edges, allowed, exact_keys, node_order, limit=240, budget=budget)
        partial_matches: list[tuple[dict[str, int], tuple[int, ...]]] = []
        if len(exact_assignments) < result_limit and not budget.exhausted:
            partial_matches = self.solve_partial(edges, allowed, exact_keys, node_order, limit=240, budget=budget)

        all_person_ids = {person_id for assignment in exact_assignments for person_id in assignment.values()}
        all_person_ids.update(person_id for assignment, _, _, _ in near_matches for person_id in assignment.values())
        all_person_ids.update(person_id for assignment, _ in partial_matches for person_id in assignment.values())
        metadata = self.people_metadata(all_person_ids)

        built: list[dict[str, Any]] = []
        for assignment in exact_assignments:
            item = self._build_result(assignment, edges, metadata, region, age_span)
            if item:
                built.append(item)
        for assignment, relaxed_index, actual_relation, evidence in near_matches:
            item = self._build_result(
                assignment,
                edges,
                metadata,
                region,
                age_span,
                relaxed_index,
                actual_relation,
                evidence,
            )
            if item:
                built.append(item)
        for assignment, relaxed_indices in partial_matches:
            relaxed_edges: dict[int, tuple[str, dict[str, Any] | None]] = {}
            for index in relaxed_indices:
                edge = edges[index]
                alternative = self._alternative_between(
                    assignment[edge.from_node],
                    assignment[edge.to_node],
                    edge.relation,
                )
                relaxed_edges[index] = alternative if alternative else ("未记录", None)
            item = self._build_result(
                assignment,
                edges,
                metadata,
                region,
                age_span,
                relaxed_edges=relaxed_edges,
            )
            if item:
                built.append(item)

        built.sort(
            key=lambda item: (
                item["score"],
                sum(1 for edge in item["edges"] if edge["status"] == "exact"),
                -sum(person["id"] for person in item["people"]),
            ),
            reverse=True,
        )
        candidate_pool: list[dict[str, Any]] = []
        seen_person_sets: set[tuple[int, ...]] = set()
        for item in built:
            person_set = tuple(sorted(person["id"] for person in item["people"]))
            if person_set in seen_person_sets:
                continue
            seen_person_sets.add(person_set)
            candidate_pool.append(item)

        unique: list[dict[str, Any]] = []
        used_person_ids: set[int] = set()
        used_person_names: set[str] = set()
        used_dynasties: set[str] = set()

        def dynasty_bucket(item: dict[str, Any]) -> str:
            counts: dict[str, int] = {}
            for person in item["people"]:
                label = str(person.get("dynasty") or "时代未详")
                counts[label] = counts.get(label, 0) + 1
            return max(counts, key=counts.get) if counts else "时代未详"

        def add_if_people_are_new(item: dict[str, Any]) -> bool:
            ids = {int(person["id"]) for person in item["people"]}
            names = {str(person["name"]).strip() for person in item["people"]}
            if ids & used_person_ids or names & used_person_names:
                return False
            unique.append(item)
            used_person_ids.update(ids)
            used_person_names.update(names)
            used_dynasties.add(dynasty_bucket(item))
            return True

        if dynasty in ("不限时代", "不限"):
            for item in candidate_pool:
                if dynasty_bucket(item) in used_dynasties:
                    continue
                add_if_people_are_new(item)
                if len(unique) >= result_limit:
                    break
        if len(unique) < result_limit:
            for item in candidate_pool:
                if item in unique:
                    continue
                add_if_people_are_new(item)
                if len(unique) >= result_limit:
                    break

        elapsed_ms = round((time.perf_counter() - started) * 1000)
        stats = {
            "universe": self.people_count,
            "dynastyPeople": dynasty_people,
            "exactCandidates": len(exact_assignments),
            "nearCandidates": len(near_matches) + len(partial_matches),
            "returned": len(unique),
            "elapsedMs": elapsed_ms,
            "computedElapsedMs": elapsed_ms,
            "truncatedExactSearch": truncated_exact_search,
            "dynastyDiversity": len({dynasty_bucket(item) for item in unique}),
            "expansions": budget.expansions,
            "budgetExhausted": budget.exhausted,
            "stageTruncations": budget.stage_truncations,
            "cacheHit": False,
            "coalesced": False,
        }
        return {
            "query": {
                "nodes": node_order,
                "edges": [
                    {"from": edge.from_node, "to": edge.to_node, "relation": edge.relation}
                    for edge in edges
                ],
                "dynasty": dynasty,
                "region": region,
                "ageSpan": age_span,
            },
            "stats": stats,
            "funnel": [
                {"value": self.people_count, "label": "本地快照人物记录"},
                {"value": dynasty_people, "label": "时代范围候选人物" if dynasty in {"不限时代", "不限"} else f"{dynasty}候选人物"},
                {"value": len(exact_assignments), "label": "精确结构候选"},
                {"value": len(near_matches) + len(partial_matches), "label": "多级结构近似候选"},
                {"value": len(unique), "label": "返回真实组合"},
            ],
            "results": unique,
            "method": "运行时本地资料库约束优先图匹配；全库只求解一次，精确匹配不足时在硬计算预算内逐级计算多边图编辑距离，并保留替代关系与未记录边。",
        }

    def validate_untold_request(self, request: dict[str, Any]) -> tuple[str, str, str, str, int, int, bool, bool, str, int]:
        dynasty = str(request.get("dynasty", "不限时代"))
        if dynasty not in (*DYNASTY_CODES.keys(), "不限时代", "不限"):
            raise MotifQueryError(f"暂不支持“{dynasty}”时代筛选")
        region = str(request.get("region", "不限地点"))
        if region not in (*REGION_BOXES.keys(), "不限地点", "不限"):
            raise MotifQueryError(f"暂不支持“{region}”地点筛选")
        gender = str(request.get("gender", "不限性别"))
        if gender not in SOLO_GENDERS:
            raise MotifQueryError(f"暂不支持“{gender}”性别筛选")
        place_keyword = str(request.get("placeKeyword") or "").strip()
        if len(place_keyword) > 24:
            raise MotifQueryError("地点描述不能超过二十四个字")
        try:
            minimum_turns = int(request.get("minimumTurningPoints", 2))
            minimum_sources = int(request.get("minimumSources", 2))
        except (TypeError, ValueError) as exc:
            raise MotifQueryError("转折与史料门槛必须是整数") from exc
        if minimum_turns not in (2, 4, 6, 10):
            raise MotifQueryError("可辨识转折门槛只能选择二、四、六或十")
        if minimum_sources not in (1, 2, 4, 8):
            raise MotifQueryError("史料门槛只能选择一、二、四或八种来源")
        require_relations = bool(request.get("requireRelations", True))
        prefer_migration = bool(request.get("preferMigration", True))
        career_pattern = str(request.get("careerPattern") or "不限")
        if career_pattern not in CAREER_PATTERNS:
            raise MotifQueryError(f"暂不支持“{career_pattern}”职业轨迹")
        try:
            minimum_career_cycles = int(request.get("minimumCareerCycles") or 0)
        except (TypeError, ValueError) as exc:
            raise MotifQueryError("职业起伏次数必须是整数") from exc
        if not 0 <= minimum_career_cycles <= 10:
            raise MotifQueryError("职业起伏次数只能在零到十之间")
        if career_pattern == "贬后再升" and minimum_career_cycles < 1:
            minimum_career_cycles = 1
        if career_pattern == "不限":
            minimum_career_cycles = 0
        return (
            dynasty, region, gender, place_keyword, minimum_turns, minimum_sources,
            require_relations, prefer_migration, career_pattern, minimum_career_cycles,
        )

    @staticmethod
    def _rows_as_dicts(cursor: sqlite3.Cursor) -> list[dict[str, Any]]:
        columns = [item[0] for item in cursor.description]
        return [dict(zip(columns, row, strict=True)) for row in cursor.fetchall()]

    def _career_cycles(self, person_ids: list[int], requested: int) -> dict[int, dict[str, Any]]:
        if not person_ids:
            return {}
        placeholders = ",".join("?" for _ in person_ids)
        with self.connect() as db:
            rows = self._rows_as_dicts(
                db.execute(
                    f"""
                    SELECT po.c_personid AS personId, po.c_posting_id AS postingId,
                           po.c_firstyear AS year, po.c_sequence AS sequence,
                           typ.c_appt_type_code AS movementType,
                           COALESCE(ap.c_appt_desc_chn, '任免') AS appointment,
                           COALESCE(oc.c_office_chn, '官职未详') AS office,
                           COALESCE(ac.c_name_chn, '地点未详') AS place,
                           po.c_source AS sourceId,
                           COALESCE(tx.c_title_chn, '未注明来源') AS sourceTitle,
                           COALESCE(po.c_pages, '—') AS pages,
                           'POSTED_TO_OFFICE_DATA · 人物 ' || po.c_personid ||
                           ' · 任官 ' || po.c_posting_id || ' · 任免类型 ' || po.c_appt_code AS coordinate
                    FROM POSTED_TO_OFFICE_DATA po
                    JOIN APPOINTMENT_CODE_TYPE_REL typ
                      ON typ.c_appt_code=po.c_appt_code AND typ.c_appt_type_code IN ('06','13')
                    LEFT JOIN APPOINTMENT_CODES ap ON ap.c_appt_code=po.c_appt_code
                    LEFT JOIN OFFICE_CODES oc ON oc.c_office_id=po.c_office_id
                    LEFT JOIN POSTED_TO_ADDR_DATA pa
                      ON pa.c_posting_id=po.c_posting_id AND pa.c_personid=po.c_personid AND pa.c_office_id=po.c_office_id
                    LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=pa.c_addr_id
                    LEFT JOIN TEXT_CODES tx ON tx.c_textid=po.c_source
                    WHERE po.c_personid IN ({placeholders})
                    ORDER BY po.c_personid,
                             CASE WHEN po.c_firstyear>0 THEN po.c_firstyear ELSE 9999 END,
                             COALESCE(po.c_sequence,9999), po.c_posting_id
                    """,
                    tuple(person_ids),
                )
            )

        by_person: dict[int, list[dict[str, Any]]] = {}
        seen_events: set[tuple[int, int, str]] = set()
        for row in rows:
            person_id = int(row["personId"])
            event_key = (person_id, int(row["postingId"]), str(row["movementType"]))
            if event_key in seen_events:
                continue
            seen_events.add(event_key)
            row["year"] = int(row.get("year") or 0) or None
            row["sequence"] = int(row.get("sequence")) if row.get("sequence") is not None else None
            row["sourceId"] = int(row.get("sourceId") or 0)
            by_person.setdefault(person_id, []).append(row)

        def is_later(demotion: dict[str, Any], promotion: dict[str, Any]) -> bool:
            demotion_year = demotion.get("year")
            promotion_year = promotion.get("year")
            if demotion_year and promotion_year:
                if promotion_year != demotion_year:
                    return int(promotion_year) > int(demotion_year)
                left = demotion.get("sequence")
                right = promotion.get("sequence")
                return left is not None and right is not None and int(right) > int(left)
            left = demotion.get("sequence")
            right = promotion.get("sequence")
            return (
                not demotion_year and not promotion_year
                and left is not None and right is not None
                and int(right) > int(left)
            )

        output: dict[int, dict[str, Any]] = {}
        for person_id, events in by_person.items():
            demotions = [item for item in events if item["movementType"] == "13"]
            promotions = [item for item in events if item["movementType"] == "06"]
            used_promotions: set[int] = set()
            pairs: list[dict[str, Any]] = []
            for demotion in demotions:
                eligible = [
                    promotion for promotion in promotions
                    if int(promotion["postingId"]) not in used_promotions and is_later(demotion, promotion)
                ]
                if not eligible:
                    continue
                promotion = min(
                    eligible,
                    key=lambda item: (
                        int(item.get("year") or 9999),
                        int(item.get("sequence") if item.get("sequence") is not None else 9999),
                        int(item["postingId"]),
                    ),
                )
                used_promotions.add(int(promotion["postingId"]))

                def public_event(item: dict[str, Any], kind: str) -> dict[str, Any]:
                    return {
                        "kind": kind,
                        "year": item.get("year"),
                        "sequence": item.get("sequence"),
                        "appointment": item["appointment"],
                        "office": item["office"],
                        "place": item["place"],
                        "sourceId": item["sourceId"],
                        "sourceTitle": item["sourceTitle"],
                        "pages": item["pages"],
                        "coordinate": item["coordinate"],
                    }

                pairs.append(
                    {
                        "demotion": public_event(demotion, "贬降"),
                        "promotion": public_event(promotion, "再升"),
                    }
                )
            if pairs:
                output[person_id] = {
                    "pattern": "贬后再升",
                    "requestedCycles": requested,
                    "verifiedCycles": len(pairs),
                    "datedCycles": sum(1 for pair in pairs if pair["demotion"].get("year") and pair["promotion"].get("year")),
                    "exact": len(pairs) >= requested,
                    "pairs": pairs,
                    "basis": "依据任官记录表中的“贬”类与“擢升”类任免代码，按有年份或明确次序的记录一一配对。",
                }
        return output

    def _untold_packet(self, profile: dict[str, Any]) -> dict[str, Any]:
        person_id = int(profile["id"])
        with self.connect() as db:
            timeline = self._rows_as_dicts(
                db.execute(
                    """
                    WITH life AS (
                      SELECT b.c_birthyear AS year, '生年' AS kind,
                             '出生' AS label, a.c_name_chn AS place,
                             0 AS sourceId, '人物主表' AS sourceTitle, '—' AS pages,
                             'BIOG_MAIN' AS tableName, 1 AS sequence
                      FROM BIOG_MAIN b LEFT JOIN ADDR_CODES a ON a.c_addr_id=b.c_index_addr_id
                      WHERE b.c_personid=:person_id AND b.c_birthyear>0
                      UNION ALL
                      SELECT en.c_year, '入仕', COALESCE(ec.c_entry_desc_chn, '入仕记录'),
                             ac.c_name_chn, en.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(en.c_pages, '—'), 'ENTRY_DATA', 2
                      FROM ENTRY_DATA en
                      LEFT JOIN ENTRY_CODES ec ON ec.c_entry_code=en.c_entry_code
                      LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=en.c_entry_addr_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=en.c_source
                      WHERE en.c_personid=:person_id
                      UNION ALL
                      SELECT st.c_firstyear, '身份', COALESCE(sc.c_status_desc_chn, '身份变化'),
                             NULL, st.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(st.c_pages, '—'), 'STATUS_DATA', 3
                      FROM STATUS_DATA st
                      LEFT JOIN STATUS_CODES sc ON sc.c_status_code=st.c_status_code
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=st.c_source
                      WHERE st.c_personid=:person_id
                      UNION ALL
                      SELECT po.c_firstyear, '任官', COALESCE(oc.c_office_chn, '任官记录'),
                             ac.c_name_chn, po.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(po.c_pages, '—'), 'POSTED_TO_OFFICE_DATA', 4
                      FROM POSTED_TO_OFFICE_DATA po
                      LEFT JOIN OFFICE_CODES oc ON oc.c_office_id=po.c_office_id
                      LEFT JOIN POSTED_TO_ADDR_DATA pa ON pa.c_posting_id=po.c_posting_id AND pa.c_personid=po.c_personid AND pa.c_office_id=po.c_office_id
                      LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=pa.c_addr_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=po.c_source
                      WHERE po.c_personid=:person_id
                      UNION ALL
                      SELECT ev.c_year, '事件', COALESCE(ev.c_event, ec.c_event_name_chn, '人物事件'),
                             ac.c_name_chn, ev.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(ev.c_pages, '—'), 'EVENTS_DATA', 5
                      FROM EVENTS_DATA ev
                      LEFT JOIN EVENT_CODES ec ON ec.c_event_code=ev.c_event_code
                      LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=ev.c_addr_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=ev.c_source
                      WHERE ev.c_personid=:person_id
                      UNION ALL
                      SELECT ad.c_firstyear, '地点', COALESCE(at.c_addr_desc_chn, '地点关联') || '：' || COALESCE(ac.c_name_chn, '地点未详'),
                             ac.c_name_chn, ad.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(ad.c_pages, '—'), 'BIOG_ADDR_DATA', 6
                      FROM BIOG_ADDR_DATA ad
                      LEFT JOIN BIOG_ADDR_CODES at ON at.c_addr_type=ad.c_addr_type
                      LEFT JOIN ADDR_CODES ac ON ac.c_addr_id=ad.c_addr_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=ad.c_source
                      WHERE ad.c_personid=:person_id AND COALESCE(ad.c_delete,0)=0
                      UNION ALL
                      SELECT ass.c_assoc_first_year, '关系', COALESCE(code.c_assoc_desc_chn, '社会关系') || '：' || COALESCE(other.c_name_chn, '未详'),
                             NULL, ass.c_source, COALESCE(tx.c_title_chn, '未注明来源'),
                             COALESCE(ass.c_pages, '—'), 'ASSOC_DATA', 7
                      FROM ASSOC_DATA ass
                      LEFT JOIN ASSOC_CODES code ON code.c_assoc_code=ass.c_assoc_code
                      LEFT JOIN BIOG_MAIN other ON other.c_personid=ass.c_assoc_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=ass.c_source
                      WHERE ass.c_personid=:person_id
                      UNION ALL
                      SELECT b.c_deathyear, '卒年', '去世', NULL,
                             0, '人物主表', '—', 'BIOG_MAIN', 9
                      FROM BIOG_MAIN b WHERE b.c_personid=:person_id AND b.c_deathyear>0
                    )
                    SELECT year, kind, label, place, sourceId, sourceTitle, pages,
                           tableName || ' · 人物 ' || :person_id AS coordinate
                    FROM life
                    ORDER BY CASE WHEN year IS NULL OR year<=0 THEN 1 ELSE 0 END,
                             year, sequence
                    LIMIT 28
                    """,
                    {"person_id": person_id},
                )
            )
            cast = self._rows_as_dicts(
                db.execute(
                    """
                    WITH relations AS (
                      SELECT ad.c_assoc_id AS id, COALESCE(other.c_name_chn, '未详') AS name,
                             COALESCE(ac.c_assoc_desc_chn, '社会关系') AS relation,
                             '社会关系' AS kind, ad.c_assoc_first_year AS year,
                             COALESCE(tx.c_title_chn, '未注明来源') AS source,
                             COALESCE(ad.c_pages, '—') AS pages, ad.c_source AS sourceId,
                             'ASSOC_DATA' AS tableName
                      FROM ASSOC_DATA ad
                      LEFT JOIN ASSOC_CODES ac ON ac.c_assoc_code=ad.c_assoc_code
                      LEFT JOIN BIOG_MAIN other ON other.c_personid=ad.c_assoc_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=ad.c_source
                      WHERE ad.c_personid=:person_id AND ad.c_assoc_id>0
                      UNION ALL
                      SELECT kd.c_kin_id, COALESCE(other.c_name_chn, '未详'),
                             COALESCE(kc.c_kinrel_chn, '亲属'), '亲属关系', NULL,
                             COALESCE(tx.c_title_chn, '未注明来源'), COALESCE(kd.c_pages, '—'),
                             kd.c_source, 'KIN_DATA'
                      FROM KIN_DATA kd
                      LEFT JOIN KINSHIP_CODES kc ON kc.c_kincode=kd.c_kin_code
                      LEFT JOIN BIOG_MAIN other ON other.c_personid=kd.c_kin_id
                      LEFT JOIN TEXT_CODES tx ON tx.c_textid=kd.c_source
                      WHERE kd.c_personid=:person_id AND kd.c_kin_id>0
                    )
                    SELECT id, name, relation, kind, year, source, pages,
                           tableName || ' · 人物 ' || :person_id || ' → 人物 ' || id AS coordinate
                    FROM relations
                    GROUP BY id, relation, kind
                    ORDER BY (sourceId>0) DESC, (year>0) DESC, name
                    LIMIT 10
                    """,
                    {"person_id": person_id},
                )
            )
            sources = self._rows_as_dicts(
                db.execute(
                    """
                    SELECT bs.c_textid AS id, COALESCE(tc.c_title_chn, '题名未详') AS title,
                           COUNT(*) AS records, MAX(COALESCE(bs.c_main_source,0)) AS mainSource,
                           COALESCE(GROUP_CONCAT(DISTINCT NULLIF(bs.c_pages,'')), '—') AS pages,
                           'BIOG_SOURCE_DATA · 人物 ' || bs.c_personid || ' · 来源 ' || bs.c_textid AS coordinate
                    FROM BIOG_SOURCE_DATA bs
                    LEFT JOIN TEXT_CODES tc ON tc.c_textid=bs.c_textid
                    WHERE bs.c_personid=:person_id
                    GROUP BY bs.c_textid, tc.c_title_chn
                    ORDER BY mainSource DESC, records DESC, title
                    LIMIT 12
                    """,
                    {"person_id": person_id},
                )
            )

        for item in timeline:
            year = item.get("year")
            item["year"] = int(year) if year is not None and int(year) > 0 else None
            item["sourceId"] = int(item.get("sourceId") or 0)
        dated = [item for item in timeline if item.get("year")]
        unknown_date_count = len(timeline) - len(dated)
        gaps: list[dict[str, Any]] = []
        if not profile.get("birth"):
            gaps.append({"title": "生年未著录", "detail": "现有结构化资料没有给出确定生年，可创作人物早年，但不能写成已证实事实。"})
        if not profile.get("death"):
            gaps.append({"title": "卒年未著录", "detail": "现有结构化资料没有给出确定卒年，晚年结局需要继续查证。"})
        years = sorted({int(item["year"]) for item in dated})
        for left, right in zip(years, years[1:]):
            if right - left >= 10:
                gaps.append({"title": f"{left}—{right} 年资料留白", "detail": f"两条有年人生记录之间相隔 {right-left} 年，适合继续查找文本与地方资料。"})
            if len(gaps) >= 4:
                break
        if unknown_date_count:
            gaps.append({"title": f"{unknown_date_count} 条记录未标具体年份", "detail": "这些关系或履历真实存在，但当前结构化字段不足以确定先后次序。"})
        if not gaps:
            gaps.append({"title": "节点之间仍有叙事空白", "detail": "结构化资料能确认节点，不能自动证明人物动机、现场对话与节点之间的因果。"})

        first_arc = dated[0] if dated else (timeline[0] if timeline else None)
        last_arc = dated[-1] if dated else (timeline[-1] if timeline else None)
        if first_arc and last_arc and first_arc is not last_arc:
            arc_phrase = f"从“{first_arc['label']}”走到“{last_arc['label']}”"
        elif first_arc:
            arc_phrase = f"以“{first_arc['label']}”留下人生切口"
        else:
            arc_phrase = "在零散资料中留下可继续追索的人生线索"
        gender_word = "女性" if profile.get("gender") == "女性" else "人物"
        career_match = profile.get("careerMatch") if isinstance(profile.get("careerMatch"), dict) else None
        if career_match:
            first_pair = career_match["pairs"][0]
            demotion = first_pair["demotion"]
            promotion = first_pair["promotion"]
            demotion_time = f"{demotion['year']}年" if demotion.get("year") else "次序可辨、年份未详时"
            promotion_time = f"{promotion['year']}年" if promotion.get("year") else "随后"
            gap = int(career_match["requestedCycles"]) - int(career_match["verifiedCycles"])
            match_phrase = (
                f"完整达到所求的 {career_match['requestedCycles']} 次"
                if career_match["exact"]
                else f"当前只明确核验 {career_match['verifiedCycles']} 次，距所求还差 {gap} 次"
            )
            hook = (
                f"资料库可明确追到：{demotion_time}{demotion['appointment']}为“{demotion['office']}”，"
                f"{promotion_time}{promotion['appointment']}为“{promotion['office']}”；"
                f"{match_phrase}，没有拿普通任官节点凑数。"
            )
        else:
            hook = (
                f"一位出自{profile.get('origin') or '地点未详'}的{profile.get('dynasty') or '时代未详'}{gender_word}，"
                f"{arc_phrase}；其一生连接 {profile['relationshipPeople']} 位真实人物、"
                f"{profile['locations']} 处地点和 {profile['turningPoints']} 条可辨识人生节点。"
            )
        career_facts = []
        if career_match:
            for pair in career_match["pairs"]:
                for event in (pair["demotion"], pair["promotion"]):
                    event_time = f"{event['year']}年" if event.get("year") else "年份未详"
                    career_facts.append(
                        {
                            "claim": f"{event_time}，{event['appointment']}：{event['office']}",
                            "source": event["sourceTitle"],
                            "pages": event["pages"],
                            "coordinate": event["coordinate"],
                        }
                    )
        facts = career_facts + [
            {
                "claim": f"{item['year']}年，{item['label']}" if item.get("year") else item["label"],
                "source": item["sourceTitle"],
                "pages": item["pages"],
                "coordinate": item["coordinate"],
            }
            for item in timeline[: max(0, 8 - len(career_facts))]
        ]
        profile["hook"] = hook
        profile["cast"] = cast
        profile["trueArc"] = timeline
        profile["sourceMap"] = {
            "sources": sources,
            "categoryCounts": [
                {"label": "地点", "count": profile["addressRecords"]},
                {"label": "任官", "count": profile["officeRecords"]},
                {"label": "入仕", "count": profile["entryRecords"]},
                {"label": "身份", "count": profile["statusRecords"]},
                {"label": "事件", "count": profile["eventRecords"]},
                {"label": "社会与亲属", "count": profile["relationshipRecords"]},
                {"label": "著述", "count": profile["textRecords"]},
            ],
        }
        profile["adaptationSpace"] = {
            "facts": facts,
            "gaps": gaps[:5],
            "conflicts": [],
            "conflictNote": "当前结构化字段未自动检出明确冲突；这不等于诸来源完全一致，开发前仍需核读原文。",
        }
        return profile

    def _public_exposure(self, profiles: list[dict[str, Any]]) -> bool:
        """Add a no-key public page-view signal; retain the local estimate on failure."""
        cache: dict[str, dict[str, Any]] = {}
        try:
            if UNTOLD_EXPOSURE_CACHE.exists():
                loaded = json.loads(UNTOLD_EXPOSURE_CACHE.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    cache = loaded
        except (OSError, json.JSONDecodeError):
            cache = {}
        now = int(time.time())
        fresh_seconds = 7 * 24 * 60 * 60
        missing = [
            str(item["name"])
            for item in profiles
            if not isinstance(cache.get(str(item["name"])), dict)
            or int(cache[str(item["name"])].get("version") or 0) != 2
            or now - int(cache[str(item["name"])].get("fetchedAt") or 0) > fresh_seconds
        ]
        fetched_any = False
        try:
            for start in range(0, len(missing), 6):
                names = missing[start : start + 6]
                if not names:
                    continue
                continuation: dict[str, str] = {}
                collected: dict[str, int] = {}
                for _ in range(8):
                    query = {
                        "action": "query",
                        "prop": "pageviews",
                        "titles": "|".join(names),
                        "pvipdays": "60",
                        "format": "json",
                        **continuation,
                    }
                    url = "https://zh.wikipedia.org/w/api.php?" + urllib.parse.urlencode(query)
                    request = urllib.request.Request(url, headers={"User-Agent": "MOTIF-Untold/0.2 local story research"})
                    with urllib.request.urlopen(request, timeout=8) as response:
                        payload = json.loads(response.read().decode("utf-8"))
                    for page in payload.get("query", {}).get("pages", {}).values():
                        title = str(page.get("title") or "")
                        views = sum(int(value or 0) for value in (page.get("pageviews") or {}).values())
                        if title:
                            collected[title] = max(collected.get(title, 0), views)
                    raw_continue = payload.get("continue")
                    if not isinstance(raw_continue, dict):
                        break
                    continuation = {str(key): str(value) for key, value in raw_continue.items()}
                for name in names:
                    cache[name] = {"version": 2, "views": int(collected.get(name, 0)), "fetchedAt": now}
                fetched_any = True
            if fetched_any:
                UNTOLD_EXPOSURE_CACHE.parent.mkdir(parents=True, exist_ok=True)
                temporary = UNTOLD_EXPOSURE_CACHE.with_suffix(".tmp")
                temporary.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
                temporary.replace(UNTOLD_EXPOSURE_CACHE)
        except (OSError, ValueError, json.JSONDecodeError):
            pass

        available = False
        for profile in profiles:
            cached = cache.get(str(profile["name"]))
            if not isinstance(cached, dict):
                profile["externalExposureAvailable"] = False
                profile["modernViews60Days"] = None
                continue
            views = int(cached.get("views") or 0)
            external_score = min(100, round(math.log10(views + 1) * 31))
            profile["modernViews60Days"] = views
            profile["externalExposureAvailable"] = True
            profile["modernExposureEstimate"] = max(int(profile["modernExposureEstimate"]), external_score)
            migration_bonus = 7 if profile.get("preferMigration") and int(profile.get("locations") or 0) >= 2 else 0
            profile["hiddenScore"] = min(
                99,
                round(
                    int(profile["dramaPotential"]) * 0.35
                    + int(profile["sourceCoverage"]) * 0.35
                    + (100 - int(profile["modernExposureEstimate"])) * 0.30
                    + migration_bonus
                ),
            )
            available = True
        return available

    def search_untold(self, request: dict[str, Any], result_limit: int = 6) -> dict[str, Any]:
        started = time.perf_counter()
        (
            dynasty, region, gender, place_keyword, minimum_turns, minimum_sources,
            require_relations, prefer_migration, career_pattern, minimum_career_cycles,
        ) = self.validate_untold_request(request)
        where = ["b.c_name_chn IS NOT NULL", "TRIM(b.c_name_chn)<>''"]
        params: list[Any] = []
        if dynasty not in ("不限时代", "不限"):
            where.append("b.c_dy=?")
            params.append(DYNASTY_CODES[dynasty])
        if gender == "女性":
            where.append("b.c_female=1")
        elif gender == "男性":
            where.append("b.c_female=0")
        if region not in ("不限地点", "不限"):
            box = REGION_BOXES[region]
            where.extend(["ia.x_coord BETWEEN ? AND ?", "ia.y_coord BETWEEN ? AND ?"])
            params.extend(box)
        if place_keyword:
            where.append(
                "(ia.c_name_chn LIKE ? OR EXISTS (SELECT 1 FROM BIOG_ADDR_DATA uad JOIN ADDR_CODES uac ON uac.c_addr_id=uad.c_addr_id WHERE uad.c_personid=b.c_personid AND COALESCE(uad.c_delete,0)=0 AND uac.c_name_chn LIKE ?))"
            )
            params.extend((f"%{place_keyword}%", f"%{place_keyword}%"))
        where_sql = " AND ".join(where)

        with self.connect() as db:
            demographic_count = int(
                db.execute(
                    f"SELECT COUNT(*) FROM BIOG_MAIN b LEFT JOIN ADDR_CODES ia ON ia.c_addr_id=b.c_index_addr_id WHERE {where_sql}",
                    tuple(params),
                ).fetchone()[0]
            )
            metrics_where_sql = where_sql
            metrics_params = list(params)
            if career_pattern == "贬后再升":
                career_person_ids = [
                    int(row[0])
                    for row in db.execute(
                        """
                        SELECT DISTINCT down_post.c_personid
                        FROM POSTED_TO_OFFICE_DATA down_post
                        JOIN APPOINTMENT_CODE_TYPE_REL down_type
                          ON down_type.c_appt_code=down_post.c_appt_code AND down_type.c_appt_type_code='13'
                        JOIN POSTED_TO_OFFICE_DATA up_post ON up_post.c_personid=down_post.c_personid
                        JOIN APPOINTMENT_CODE_TYPE_REL up_type
                          ON up_type.c_appt_code=up_post.c_appt_code AND up_type.c_appt_type_code='06'
                        """
                    )
                ]
                if career_person_ids:
                    career_id_sql = ",".join(str(item) for item in career_person_ids)
                    metrics_where_sql += f" AND b.c_personid IN ({career_id_sql})"
                else:
                    metrics_where_sql += " AND 1=0"
            scope_and = f"AND c_personid IN ({career_id_sql})" if career_pattern == "贬后再升" and career_person_ids else ""
            relation_floor = 2 if require_relations else 0
            migration_bonus = 7 if prefer_migration else 0
            candidate_limit = 2000 if career_pattern == "贬后再升" else max(result_limit * 6, 24)
            rows = self._rows_as_dicts(
                db.execute(
                    f"""
                    WITH
                    addr AS (SELECT c_personid, COUNT(*) records, COUNT(DISTINCT c_addr_id) locations FROM BIOG_ADDR_DATA WHERE COALESCE(c_delete,0)=0 {scope_and} GROUP BY c_personid),
                    office AS (SELECT c_personid, COUNT(*) records, COUNT(DISTINCT c_office_id) kinds FROM POSTED_TO_OFFICE_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    entry AS (SELECT c_personid, COUNT(*) records FROM ENTRY_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    status AS (SELECT c_personid, COUNT(*) records FROM STATUS_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    event AS (SELECT c_personid, COUNT(*) records FROM EVENTS_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    source AS (SELECT c_personid, COUNT(*) records, COUNT(DISTINCT c_textid) kinds FROM BIOG_SOURCE_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    assoc AS (SELECT c_personid, COUNT(*) records, COUNT(DISTINCT c_assoc_id) people FROM ASSOC_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    kin AS (SELECT c_personid, COUNT(*) records, COUNT(DISTINCT c_kin_id) people FROM KIN_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    text AS (SELECT c_personid, COUNT(*) records FROM BIOG_TEXT_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    alt AS (SELECT c_personid, COUNT(*) records FROM ALTNAME_DATA WHERE 1=1 {scope_and} GROUP BY c_personid),
                    metrics AS (
                      SELECT b.c_personid AS id, b.c_name_chn AS name,
                             b.c_birthyear AS birth, b.c_deathyear AS death,
                             d.c_dynasty_chn AS dynasty, COALESCE(ia.c_name_chn, '地点未著录') AS origin,
                             CASE WHEN b.c_female=1 THEN '女性' WHEN b.c_female=0 THEN '男性' ELSE '未注明' END AS gender,
                             COALESCE(addr.records,0) AS addressRecords,
                             COALESCE(office.records,0) AS officeRecords,
                             COALESCE(entry.records,0) AS entryRecords,
                             COALESCE(status.records,0) AS statusRecords,
                             COALESCE(event.records,0) AS eventRecords,
                             COALESCE(assoc.records,0)+COALESCE(kin.records,0) AS relationshipRecords,
                             COALESCE(text.records,0) AS textRecords,
                             COALESCE(addr.records,0)+COALESCE(office.records,0)+COALESCE(entry.records,0)+COALESCE(status.records,0)+COALESCE(event.records,0) AS turningPoints,
                             COALESCE(assoc.people,0)+COALESCE(kin.people,0) AS relationshipPeople,
                             COALESCE(addr.locations,0) AS locations,
                             COALESCE(source.kinds,0) AS sourceCount,
                             1+COALESCE(addr.records,0)+COALESCE(office.records,0)+COALESCE(entry.records,0)+COALESCE(status.records,0)+COALESCE(event.records,0)+COALESCE(source.records,0)+COALESCE(assoc.records,0)+COALESCE(kin.records,0)+COALESCE(text.records,0) AS recordTotal,
                             COALESCE(alt.records,0) AS alternateNames
                      FROM BIOG_MAIN b
                      LEFT JOIN DYNASTIES d ON d.c_dy=b.c_dy
                      LEFT JOIN ADDR_CODES ia ON ia.c_addr_id=b.c_index_addr_id
                      LEFT JOIN addr ON addr.c_personid=b.c_personid
                      LEFT JOIN office ON office.c_personid=b.c_personid
                      LEFT JOIN entry ON entry.c_personid=b.c_personid
                      LEFT JOIN status ON status.c_personid=b.c_personid
                      LEFT JOIN event ON event.c_personid=b.c_personid
                      LEFT JOIN source ON source.c_personid=b.c_personid
                      LEFT JOIN assoc ON assoc.c_personid=b.c_personid
                      LEFT JOIN kin ON kin.c_personid=b.c_personid
                      LEFT JOIN text ON text.c_personid=b.c_personid
                      LEFT JOIN alt ON alt.c_personid=b.c_personid
                      WHERE {metrics_where_sql}
                    ),
                    scored AS (
                      SELECT *,
                             MIN(99, 20 + MIN(turningPoints,12)*4 + MIN(relationshipPeople,12)*2 + MIN(locations,6)*5 + CASE WHEN eventRecords>0 THEN 5 ELSE 0 END) AS dramaPotential,
                             MIN(99, 12 + MIN(sourceCount,12)*5 + MIN(recordTotal,80)*0.6) AS sourceCoverage,
                             MIN(95, 4 + MIN(relationshipPeople,40)*1.4 + MIN(textRecords,12)*4 + MIN(sourceCount,20)*1.2 + MIN(officeRecords,30)*0.5 + MIN(alternateNames,10)*2) AS modernExposureEstimate
                      FROM metrics
                      WHERE turningPoints>=? AND sourceCount>=? AND relationshipPeople>=?
                    ),
                    ranked AS (
                      SELECT *, ROUND(dramaPotential*0.35 + sourceCoverage*0.35 + (100-modernExposureEstimate)*0.30 + CASE WHEN locations>=2 THEN {migration_bonus} ELSE 0 END) AS hiddenScore,
                             COUNT(*) OVER() AS candidateCount
                      FROM scored
                    )
                    SELECT * FROM ranked
                    ORDER BY hiddenScore DESC, sourceCoverage DESC, dramaPotential DESC, id
                    LIMIT ?
                    """,
                    tuple(metrics_params + [minimum_turns, minimum_sources, relation_floor, candidate_limit]),
                )
            )

        profiles: list[dict[str, Any]] = []
        for raw in rows:
            profile = dict(raw)
            for key in (
                "id", "birth", "death", "addressRecords", "officeRecords", "entryRecords",
                "statusRecords", "eventRecords", "relationshipRecords", "textRecords",
                "turningPoints", "relationshipPeople", "locations", "sourceCount", "recordTotal",
                "alternateNames", "candidateCount",
            ):
                profile[key] = int(profile.get(key) or 0) or (None if key in {"birth", "death"} else 0)
            for key in ("dramaPotential", "sourceCoverage", "modernExposureEstimate", "hiddenScore"):
                profile[key] = int(round(float(profile.get(key) or 0)))
            profile["url"] = f"https://cbdb.fas.harvard.edu/cbdbapi/person.php?id={profile['id']}"
            profile["preferMigration"] = prefer_migration
            profiles.append(profile)

        match_mode = "exact"
        nearest_candidates = 0
        if career_pattern == "贬后再升":
            career_matches = self._career_cycles([int(item["id"]) for item in profiles], minimum_career_cycles)
            for profile in profiles:
                profile["careerMatch"] = career_matches.get(int(profile["id"]))
            verified = [item for item in profiles if item.get("careerMatch")]
            nearest_candidates = len(verified)
            exact_profiles = [item for item in verified if item["careerMatch"]["exact"]]
            profiles = exact_profiles if exact_profiles else verified
            match_mode = "exact" if exact_profiles else ("nearest" if verified else "none")
            profiles.sort(
                key=lambda item: (
                    int(item["careerMatch"]["verifiedCycles"]),
                    int(item["careerMatch"]["datedCycles"]),
                    int(item["hiddenScore"]),
                    int(item["sourceCoverage"]),
                    -int(item["id"]),
                ),
                reverse=True,
            )
            story_candidates = len(exact_profiles)
        else:
            story_candidates = int(rows[0]["candidateCount"]) if rows else 0

        exposure_profiles = profiles[: max(result_limit * 6, 24)]
        external_exposure = False if career_pattern == "贬后再升" else self._public_exposure(exposure_profiles)
        profiles = exposure_profiles
        profiles.sort(
            key=lambda item: (
                int(item.get("careerMatch", {}).get("verifiedCycles") or 0),
                int(item.get("careerMatch", {}).get("datedCycles") or 0),
                int(item["hiddenScore"]),
                int(item["sourceCoverage"]),
                int(item["dramaPotential"]),
                -int(item["id"]),
            ),
            reverse=True,
        )
        leads = [self._untold_packet(item) for item in profiles[:result_limit]]

        elapsed_ms = round((time.perf_counter() - started) * 1000)
        if career_pattern == "贬后再升":
            funnel = [
                {"value": self.people_count, "label": "本地快照人物记录"},
                {"value": demographic_count, "label": "时代、地点与性别候选"},
                {"value": nearest_candidates, "label": "至少可核验一次贬后再升"},
                {"value": story_candidates, "label": f"可核验至少{minimum_career_cycles}次"},
                {"value": len(leads), "label": "返回完整匹配" if match_mode == "exact" else "返回最接近的可核验人物"},
            ]
        else:
            funnel = [
                {"value": self.people_count, "label": "本地快照人物记录"},
                {"value": demographic_count, "label": "时代、地点与性别候选"},
                {"value": story_candidates, "label": "转折、关系与史料达标"},
                {"value": story_candidates, "label": "计算戏剧性与长尾程度"},
                {"value": len(leads), "label": "返回真实故事线索"},
            ]
        return {
            "query": {
                "dynasty": dynasty,
                "region": region,
                "gender": gender,
                "placeKeyword": place_keyword,
                "minimumTurningPoints": minimum_turns,
                "minimumSources": minimum_sources,
                "requireRelations": require_relations,
                "preferMigration": prefer_migration,
                "careerPattern": career_pattern,
                "minimumCareerCycles": minimum_career_cycles,
            },
            "stats": {
                "universe": self.people_count,
                "demographicCandidates": demographic_count,
                "storyCandidates": story_candidates,
                "nearestCandidates": nearest_candidates,
                "returned": len(leads),
                "elapsedMs": elapsed_ms,
                "matchMode": match_mode,
            },
            "funnel": funnel,
            "leads": leads,
            "method": (
                "具体职业轨迹只依据任官记录中的贬降类与擢升类代码，并按有年份或明确次序的记录一一配对；不足用户要求时只返回明确标注差距的最近结果。"
                if career_pattern == "贬后再升"
                else "直接聚合本地人物的地点、任官、入仕、身份、事件、亲属、社会关系、著述与来源记录；长尾分为资料库内估计，尚未冒充互联网或影视曝光事实。"
            ),
            "exposureBasis": (
                "现代曝光值结合中文百科近六十日同名页面浏览量与资料库内关系、著述、来源、别名密度估算；同名页面只作选题初筛，不冒充人物身份核验。"
                if external_exposure
                else "公开页面浏览量暂时不可用；本次现代曝光值仅依据资料库内关系连接、著述、来源与别名密度估算。"
            ),
        }

    def health(self) -> dict[str, Any]:
        return {
            "ok": True,
            "databasePath": str(self.db_path),
            "people": self.people_count,
            "associations": self.association_count,
            "kinships": self.kinship_count,
            "loadedRelations": {name: len(index.pairs) for name, index in self._indexes.items()},
            "supportedRelations": list(RELATION_DEFS),
        }

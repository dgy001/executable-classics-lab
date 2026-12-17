#!/usr/bin/env python3
"""Fast acceptance checks proving that runtime inputs produce different CBDB results."""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "server"))

from query_engine import (  # noqa: E402
    MotifEngine,
    MotifQueryError,
    RELATION_DEFS,
    SPOUSE_KIN_CODES,
    SearchCancelled,
)


def run() -> None:
    engine = MotifEngine()
    cases = [
        {
            "name": "two-person teacher",
            "request": {"edges": [{"from": "A", "to": "B", "relation": "老师"}], "dynasty": "宋代", "region": "不限地点", "ageSpan": 999},
        },
        {
            "name": "three-person teacher-enemy",
            "request": {"edges": [{"from": "A", "to": "B", "relation": "老师"}, {"from": "A", "to": "C", "relation": "政敌"}], "dynasty": "宋代", "region": "不限地点", "ageSpan": 60},
        },
        {
            "name": "four-person sample",
            "request": {"edges": [{"from": "A", "to": "B", "relation": "老师"}, {"from": "A", "to": "C", "relation": "政敌"}, {"from": "B", "to": "D", "relation": "姻亲"}, {"from": "C", "to": "D", "relation": "同僚"}], "dynasty": "宋代", "region": "江南关联", "ageSpan": 30},
        },
    ]
    signatures = []
    report = []
    for case in cases:
        result = engine.search(case["request"])
        if not result["results"]:
            raise SystemExit(f"{case['name']}: expected at least one exact or near result")
        if set(result["query"]["nodes"]) != {person["node"] for person in result["results"][0]["people"]}:
            raise SystemExit(f"{case['name']}: result nodes do not match the submitted query")
        if len(result["results"][0]["edges"]) != len(case["request"]["edges"]):
            raise SystemExit(f"{case['name']}: result evidence does not cover every submitted edge")
        signature = tuple(person["id"] for person in result["results"][0]["people"])
        signatures.append(signature)
        report.append({"name": case["name"], "signature": signature, "stats": result["stats"]})
    if len(set(signatures)) != len(signatures):
        raise SystemExit(f"different runtime queries returned identical first-result signatures: {signatures}")

    if "君臣" in RELATION_DEFS:
        raise SystemExit("未有精确证据的“君臣”仍被暴露为精确关系")
    if tuple(RELATION_DEFS["恩主"]["codes"]) != (4, 5):
        raise SystemExit("“恩主”没有严格绑定 CBDB 恩主代码")

    spouse = engine.search(
        {
            "edges": [{"from": "A", "to": "B", "relation": "夫妻"}],
            "dynasty": "不限时代",
            "region": "不限地点",
            "ageSpan": 999,
        }
    )
    if len(spouse["results"]) != 5:
        raise SystemExit("夫妻关系没有返回五组真实候选")
    spouse_people: list[int] = []
    for result in spouse["results"]:
        spouse_people.extend(person["id"] for person in result["people"])
        edge = result["edges"][0]
        if edge["status"] != "exact" or edge["requested"] != "夫妻":
            raise SystemExit("夫妻结果没有标记为精确匹配")
        if edge["evidence"]["table"] != "KIN_DATA" or edge["evidence"]["code"] not in SPOUSE_KIN_CODES:
            raise SystemExit("夫妻结果不是来自明确配偶亲属代码")
    if len(spouse_people) != len(set(spouse_people)):
        raise SystemExit("夫妻首屏结果中出现了重复人物")
    report.append(
        {
            "name": "exact spouse relation",
            "signature": tuple(spouse_people),
            "dynastyDiversity": spouse["stats"]["dynastyDiversity"],
        }
    )

    patron = engine.search(
        {
            "edges": [{"from": "A", "to": "B", "relation": "恩主"}],
            "dynasty": "不限时代",
            "region": "不限地点",
            "ageSpan": 999,
        }
    )
    if not patron["results"] or any(
        edge["evidence"]["code"] not in (4, 5)
        or "恩主" not in edge["evidence"]["rawRelation"]
        or edge["requested"] != "恩主"
        for result in patron["results"]
        for edge in result["edges"]
    ):
        raise SystemExit("恩主查询仍存在语义错配")
    report.append(
        {
            "name": "patron semantics stay exact",
            "rawRelations": tuple(result["edges"][0]["evidence"]["rawRelation"] for result in patron["results"]),
            "dynastyDiversity": patron["stats"]["dynastyDiversity"],
        }
    )

    unrestricted = engine.search(
        {
            "edges": [{"from": "A", "to": "B", "relation": "老师"}],
            "dynasty": "不限时代",
            "region": "不限地点",
            "ageSpan": 999,
        }
    )
    unrestricted_people = [person for result in unrestricted["results"] for person in result["people"]]
    if len(unrestricted["results"]) != 5 or unrestricted["stats"]["dynastyDiversity"] < 3:
        raise SystemExit("不限时代没有呈现足够的跨时代多样性")
    if len({person["id"] for person in unrestricted_people}) != len(unrestricted_people):
        raise SystemExit("不限时代首屏重复使用同一人物")
    if len({person["name"] for person in unrestricted_people}) != len(unrestricted_people):
        raise SystemExit("不限时代首屏重复使用同名人物")
    report.append(
        {
            "name": "unrestricted era diversity",
            "dynasties": tuple(result["people"][0]["dynasty"] for result in unrestricted["results"]),
            "people": tuple(person["name"] for person in unrestricted_people),
        }
    )

    four_edge_unrestricted_request = {
        "edges": [
            {"from": "A", "to": "B", "relation": "老师"},
            {"from": "A", "to": "C", "relation": "政敌"},
            {"from": "B", "to": "D", "relation": "姻亲"},
            {"from": "C", "to": "D", "relation": "同僚"},
        ],
        "dynasty": "不限时代",
        "region": "不限地点",
        "ageSpan": 999,
    }
    started = time.perf_counter()
    four_edge_unrestricted = engine.search(four_edge_unrestricted_request)
    four_edge_wall_ms = round((time.perf_counter() - started) * 1000)
    if not four_edge_unrestricted["results"]:
        raise SystemExit("四人四边不限查询没有返回真实或近似组合")
    if four_edge_wall_ms > 3000 or four_edge_unrestricted["stats"]["elapsedMs"] > 3000:
        raise SystemExit(f"四人四边不限查询仍然过慢：{four_edge_wall_ms} ms")
    if four_edge_unrestricted["stats"]["expansions"] > 1_200_000:
        raise SystemExit("四人四边不限查询突破了候选展开硬预算")
    cached_started = time.perf_counter()
    cached_four_edge = engine.search(four_edge_unrestricted_request)
    cached_wall_ms = round((time.perf_counter() - cached_started) * 1000)
    if not cached_four_edge["stats"]["cacheHit"] or cached_wall_ms > 100:
        raise SystemExit(f"相同关系查询没有即时复用：{cached_wall_ms} ms")
    report.append(
        {
            "name": "four-edge unrestricted performance",
            "wallMs": four_edge_wall_ms,
            "cacheWallMs": cached_wall_ms,
            "stats": four_edge_unrestricted["stats"],
        }
    )

    mixed_dense_started = time.perf_counter()
    mixed_dense = engine.search(
        {
            "edges": [
                {"from": "A", "to": "B", "relation": "兄弟"},
                {"from": "A", "to": "C", "relation": "朋友"},
                {"from": "B", "to": "D", "relation": "夫妻"},
                {"from": "C", "to": "D", "relation": "朋友"},
            ],
            "dynasty": "不限时代",
            "region": "不限地点",
            "ageSpan": 999,
        }
    )
    mixed_dense_wall_ms = round((time.perf_counter() - mixed_dense_started) * 1000)
    if not mixed_dense["results"] or mixed_dense_wall_ms > 3000:
        raise SystemExit(f"亲属与朋友混合四边查询仍然过慢：{mixed_dense_wall_ms} ms")
    report.append(
        {
            "name": "mixed dense four-edge performance",
            "wallMs": mixed_dense_wall_ms,
            "stats": mixed_dense["stats"],
        }
    )

    cancellation_checks = 0

    def page_has_left() -> bool:
        nonlocal cancellation_checks
        cancellation_checks += 1
        return cancellation_checks >= 2

    cancelled_request = {
        "edges": [{"from": "A", "to": "B", "relation": "老师"}],
        "dynasty": "金代",
        "region": "不限地点",
        "ageSpan": 999,
    }
    cancelled_started = time.perf_counter()
    try:
        engine.search(cancelled_request, cancelled=page_has_left)
    except SearchCancelled:
        cancelled_wall_ms = round((time.perf_counter() - cancelled_started) * 1000)
    else:
        raise SystemExit("页面离开后，关系搜索没有停止后端计算")
    if cancelled_wall_ms > 1000:
        raise SystemExit(f"关系搜索取消响应仍然过慢：{cancelled_wall_ms} ms")
    resumed = engine.search(cancelled_request)
    if not resumed["results"]:
        raise SystemExit("取消后的相同查询无法重新正常执行")
    report.append(
        {
            "name": "disconnected search cancellation",
            "wallMs": cancelled_wall_ms,
            "checks": cancellation_checks,
            "resumedResults": len(resumed["results"]),
        }
    )

    untold = engine.search_untold(
        {
            "dynasty": "清代",
            "region": "江南关联",
            "gender": "女性",
            "minimumTurningPoints": 2,
            "minimumSources": 2,
            "requireRelations": True,
            "preferMigration": True,
        }
    )
    if len(untold["leads"]) != 6:
        raise SystemExit("one-person story mining did not return six real leads")
    for lead in untold["leads"]:
        if lead["gender"] != "女性" or lead["dynasty"] != "清":
            raise SystemExit("one-person results escaped the requested demographic filters")
        if not lead["trueArc"] or not lead["adaptationSpace"]["facts"]:
            raise SystemExit("one-person result is missing a traceable life arc or fact layer")
        if lead["relationshipPeople"] < 2 or lead["sourceCount"] < 2:
            raise SystemExit("one-person result does not meet the submitted story thresholds")
    report.append(
        {
            "name": "one-person hidden story mining",
            "signature": tuple(lead["id"] for lead in untold["leads"]),
            "first": untold["leads"][0]["name"],
            "firstHiddenScore": untold["leads"][0]["hiddenScore"],
            "externalExposure": untold["leads"][0]["externalExposureAvailable"],
            "stats": untold["stats"],
        }
    )

    multi_edge_result = engine.search(
        {
            "edges": [
                {"from": "A", "to": "B", "relation": "同僚"},
                {"from": "A", "to": "C", "relation": "同僚"},
                {"from": "A", "to": "D", "relation": "同僚"},
                {"from": "B", "to": "C", "relation": "同僚"},
                {"from": "B", "to": "D", "relation": "同僚"},
                {"from": "C", "to": "D", "relation": "同僚"},
            ],
            "dynasty": "清代",
            "region": "岭南关联",
            "ageSpan": 30,
        }
    )
    if not multi_edge_result["results"]:
        raise SystemExit("dense query should return explainable multi-edge similarities")
    first_multi = multi_edge_result["results"][0]
    exact_edges = [edge for edge in first_multi["edges"] if edge["status"] == "exact"]
    near_edges = [edge for edge in first_multi["edges"] if edge["status"] == "near"]
    if len(exact_edges) < len(first_multi["edges"]) / 2 or not near_edges:
        raise SystemExit("multi-edge similarity does not meet the minimum exact-edge coverage")
    if any(not edge.get("evidence") for edge in first_multi["edges"]):
        raise SystemExit("multi-edge similarity is missing per-edge explanations")
    report.append(
        {
            "name": "former zero now multi-edge similarity",
            "signature": tuple(person["id"] for person in first_multi["people"]),
            "exactEdges": len(exact_edges),
            "nearEdges": len(near_edges),
            "score": first_multi["score"],
            "stats": multi_edge_result["stats"],
        }
    )

    try:
        engine.search({"edges": []})
    except MotifQueryError:
        report.append({"name": "invalid empty query", "status": "rejected"})
    else:
        raise SystemExit("invalid empty query was not rejected")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    run()

#!/usr/bin/env python3
"""Build the seven-phrase workbench in a rights-safe release mode.

``public`` is the fail-safe default. It emits only a deterministic,
chronologically balanced sample with at most eight relations per phrase.
``competition`` keeps the frozen full title/index-metadata corpus for local
competition work. API-fuzzy candidates remain outside both payloads.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from collections import Counter
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
CORPUS = (
    WORKSPACE
    / "research/jingshi_rubao/data/derived/preferred/title_reuse_preferred_corpus.json"
)
CORPUS_SUMMARY = (
    WORKSPACE
    / "research/jingshi_rubao/data/derived/preferred/title_reuse_preferred_corpus.summary.json"
)
PHRASE_REGISTRY = (
    WORKSPACE / "research/jingshi_rubao/config/phrase_registry.verified.json"
)
SOURCE_OUTPUT = ROOT / "src/data/workbench.json"
PUBLIC_SAMPLE_OUTPUT = ROOT / "public/curated-research-sample.json"
COMPETITION_OUTPUT = ROOT / "public/research-corpus.json"
SOURCE_MANIFEST = ROOT / "public/source-manifest.json"
ANALYSIS = (
    WORKSPACE / "research/jingshi_rubao/data/analysis/descriptive_analysis.json"
)
INDEPENDENT_VERIFICATION = (
    WORKSPACE
    / "research/jingshi_rubao/data/verification/"
    "independent_bibliography_results.json"
)

RELEASE_MODE_ENV = "WORKBENCH_RELEASE_MODE"
PUBLIC_MODE = "public"
COMPETITION_MODE = "competition"
VALID_RELEASE_MODES = {PUBLIC_MODE, COMPETITION_MODE}
PUBLIC_SAMPLE_PER_PHRASE = 8
PUBLIC_SAMPLE_MAX_EDGES = 7 * PUBLIC_SAMPLE_PER_PHRASE

SUPPORTED_MATCH_TYPES = {
    "normalized_substring",
    "accepted_historical_variant",
}


def edge_id(phrase_slug: str, record_id: str) -> str:
    value = f"{phrase_slug}\0{record_id}".encode("utf-8")
    return f"edge-{hashlib.sha256(value).hexdigest()[:20]}"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def decade_of(year: int) -> int:
    return (year // 10) * 10


def clean_record(
    record: dict[str, Any],
    match: dict[str, Any],
    slug: str,
    independent_evidence: dict[str, Any] | None,
) -> dict[str, Any]:
    return {
        "edge_id": edge_id(slug, record["record_id"]),
        "record_id": record["record_id"],
        "year": record["year"],
        "decade": decade_of(record["year"]),
        "title": record["title"],
        "authors": record.get("authors") or [],
        "magazine": record.get("magazine") or "",
        "volume": record.get("volume") or "",
        "issue": record.get("issue") or "",
        "page": record.get("page") or "",
        "match_type": match["match_type"],
        "evidence_scope": record["evidence_scope"],
        "verification_status": record["verification_status"],
        "independent_evidence": independent_evidence,
    }


def resolve_release_mode(explicit_mode: str | None = None) -> str:
    mode = (explicit_mode or os.environ.get(RELEASE_MODE_ENV) or PUBLIC_MODE).strip()
    if mode not in VALID_RELEASE_MODES:
        allowed = ", ".join(sorted(VALID_RELEASE_MODES))
        raise SystemExit(
            f"Unsupported {RELEASE_MODE_ENV}={mode!r}; expected one of: {allowed}"
        )
    return mode


def evenly_spaced_sample(
    records: list[dict[str, Any]],
    limit: int = PUBLIC_SAMPLE_PER_PHRASE,
) -> list[dict[str, Any]]:
    """Select stable chronological quantiles, including both endpoints."""

    if limit < 1:
        raise ValueError("Sample limit must be positive")
    if len(records) <= limit:
        return list(records)
    if limit == 1:
        return [records[0]]

    last = len(records) - 1
    indices = [(position * last) // (limit - 1) for position in range(limit)]
    if len(set(indices)) != limit:
        raise AssertionError("Evenly spaced sample indices are not unique")
    return [records[index] for index in indices]


def record_counts(records: list[dict[str, Any]]) -> dict[str, Any]:
    decade_counts = Counter(str(item["decade"]) for item in records)
    match_counts = Counter(item["match_type"] for item in records)
    return {
        "strong_edges": len(records),
        "normalized_substring": match_counts["normalized_substring"],
        "accepted_historical_variant": match_counts[
            "accepted_historical_variant"
        ],
        "decades": dict(sorted(decade_counts.items())),
    }


def build_full_phrases(
    corpus: list[dict[str, Any]],
    registry: dict[str, Any],
    independent_verification: dict[str, Any],
) -> list[dict[str, Any]]:
    registry_by_phrase = {
        record["query_phrase"]: record for record in registry["records"]
    }
    phrase_edges: dict[str, list[dict[str, Any]]] = {
        record["slug"]: [] for record in registry["records"]
    }
    page_assessments = {
        item["record_id"]: item
        for item in independent_verification["summary"].get(
            "page_content_assessments",
            [],
        )
    }
    independent_by_record: dict[str, dict[str, Any]] = {}
    for item in independent_verification["records"]:
        if item.get("bibliographic_verified") or item.get("page_verified"):
            raise SystemExit(
                "Independent verification unexpectedly upgraded a strict status"
            )
        source = item["independent_source"]
        fields = item["explicit_field_assessment"]["fields"]
        page = page_assessments.get(item["record_id"]) or {}
        page_uri = page.get("page_uri")
        if not page_uri and page.get("candidate_content_locator"):
            page_uri = page["candidate_content_locator"].get("page_uri")
        independent_by_record[item["record_id"]] = {
            "provider": source["provider"],
            "source_id": source["source_id"],
            "item_identifier": source["identifier"],
            "item_uri": source["item_uri"],
            "metadata_uri": source["metadata_uri"],
            "external_container": fields["container"]["external"],
            "external_year": fields["year"]["external"],
            "external_issue": fields["issue"]["external"],
            "issue_metadata_corroborated": item[
                "issue_metadata_corroborated"
            ],
            "page_content_assessment_status": item[
                "page_content_assessment_status"
            ],
            "page_uri": page_uri,
            "bibliographic_verified": False,
            "page_verified": False,
            "non_upgrade_note": item["verification_note"],
        }

    for record in corpus:
        for match in record.get("matches", []):
            if match.get("match_type") not in SUPPORTED_MATCH_TYPES:
                continue
            phrase = match.get("query_phrase")
            source = registry_by_phrase.get(phrase)
            if source is None:
                raise SystemExit(f"Strong relation lacks verified source phrase: {phrase}")
            phrase_edges[source["slug"]].append(
                clean_record(
                    record,
                    match,
                    source["slug"],
                    independent_by_record.get(record["record_id"]),
                )
            )

    phrases = []
    for source in registry["records"]:
        edges = sorted(
            phrase_edges[source["slug"]],
            key=lambda item: (
                item["year"],
                item["magazine"],
                item["title"],
                item["record_id"],
            ),
        )
        phrases.append(
            {
                "slug": source["slug"],
                "query_phrase": source["query_phrase"],
                "source_work": source["canonical_source_work"],
                "source_section": source["canonical_source_section"],
                "source_context": source["canonical_source_context"],
                "source_context_original": source["canonical_source_context_original"],
                "relation_to_source": source["relation_to_source"],
                "accepted_variants": source.get("accepted_variants") or [],
                "is_verbatim_after_script_normalization": source[
                    "is_verbatim_after_script_normalization"
                ],
                "source_evidence": {
                    "provider": source["source_evidence"]["provider"],
                    "permanent_url": source["source_evidence"]["permanent_url"],
                    "revision_id": source["source_evidence"]["revision_id"],
                    "locator": source["source_evidence"]["locator"],
                    "quote_original": source["source_evidence"]["quote_original"],
                    "quote_sha256": source["source_evidence"]["quote_sha256"],
                },
                "cautions": source.get("cautions") or [],
                "counts": record_counts(edges),
                "records": edges,
            }
        )
    return phrases


def assert_full_corpus_matches_summary(
    phrases: list[dict[str, Any]],
    summary: dict[str, Any],
) -> tuple[int, int]:
    all_edges = [record for phrase in phrases for record in phrase["records"]]
    unique_records = {item["record_id"] for item in all_edges}
    expected_edges = sum(summary["string_supported_phrase_link_counts"].values())
    expected_records = summary["string_supported_record_count"]
    if len(all_edges) != expected_edges:
        raise SystemExit(
            f"Strong edge count drift: expected {expected_edges}, got {len(all_edges)}"
        )
    if len(unique_records) != expected_records:
        raise SystemExit(
            f"Strong record count drift: expected {expected_records}, "
            f"got {len(unique_records)}"
        )
    if len({item["edge_id"] for item in all_edges}) != len(all_edges):
        raise SystemExit("Strong edge IDs are not unique")
    return len(all_edges), len(unique_records)


def phrase_for_release(
    phrase: dict[str, Any],
    release_mode: str,
) -> dict[str, Any]:
    full_records = phrase["records"]
    selected_records = (
        evenly_spaced_sample(full_records)
        if release_mode == PUBLIC_MODE
        else list(full_records)
    )
    result = {
        key: value
        for key, value in phrase.items()
        if key not in {"counts", "records"}
    }
    result["counts"] = {
        **record_counts(selected_records),
        "research_strong_edges": len(full_records),
    }
    result["records"] = selected_records
    return result


def build_payload(
    release_mode: str,
    *,
    corpus: list[dict[str, Any]] | None = None,
    summary: dict[str, Any] | None = None,
    registry: dict[str, Any] | None = None,
    independent_verification: dict[str, Any] | None = None,
) -> dict[str, Any]:
    mode = resolve_release_mode(release_mode)
    corpus = corpus if corpus is not None else json.loads(CORPUS.read_text("utf-8"))
    summary = (
        summary
        if summary is not None
        else json.loads(CORPUS_SUMMARY.read_text("utf-8"))
    )
    registry = (
        registry
        if registry is not None
        else json.loads(PHRASE_REGISTRY.read_text("utf-8"))
    )
    independent_verification = (
        independent_verification
        if independent_verification is not None
        else json.loads(INDEPENDENT_VERIFICATION.read_text("utf-8"))
    )
    independent_summary = independent_verification["summary"]
    if (
        independent_summary["issue_metadata_corroborated_count"] != 9
        or independent_summary["bibliographic_verified_count"] != 0
        or independent_summary["page_verified_count"] != 0
    ):
        raise SystemExit("Independent verification summary drifted")

    full_phrases = build_full_phrases(
        corpus,
        registry,
        independent_verification,
    )
    research_edge_count, research_record_count = assert_full_corpus_matches_summary(
        full_phrases,
        summary,
    )
    phrases = [phrase_for_release(phrase, mode) for phrase in full_phrases]
    released_edges = [record for phrase in phrases for record in phrase["records"]]
    released_records = {item["record_id"] for item in released_edges}
    released_independent = [
        item for item in released_edges if item["independent_evidence"]
    ]
    is_public = mode == PUBLIC_MODE

    if is_public:
        per_phrase_counts = [len(phrase["records"]) for phrase in phrases]
        if any(count > PUBLIC_SAMPLE_PER_PHRASE for count in per_phrase_counts):
            raise SystemExit("Public sample exceeded its per-phrase limit")
        if len(released_edges) > PUBLIC_SAMPLE_MAX_EDGES:
            raise SystemExit("Public sample exceeded its total relation limit")

    release = {
        "mode": mode,
        "is_curated_public_sample": is_public,
        "dataset_label": (
            "公开精选样本 · 每句最多 8 条"
            if is_public
            else "竞赛／本地完整研究语料 · 请勿公开部署"
        ),
        "description": (
            "公开版按每句的时间序列确定性等距抽取，最多八条；"
            "它不是完整研究语料，也不是全国总体样本。"
            if is_public
            else "完整题名索引研究语料仅供本届竞赛非商业使用与本地核验；"
            "不得把该构建直接部署为公众数据下载服务。"
        ),
        "download_path": (
            "/curated-research-sample.json"
            if is_public
            else "/research-corpus.json"
        ),
        "download_label": (
            "公开精选样本 JSON"
            if is_public
            else "竞赛完整语料 JSON（本地）"
        ),
        "selection": {
            "method": (
                "chronological_evenly_spaced_endpoints_included"
                if is_public
                else "full_frozen_string_supported_corpus"
            ),
            "per_phrase_limit": PUBLIC_SAMPLE_PER_PHRASE if is_public else None,
            "total_edge_limit": PUBLIC_SAMPLE_MAX_EDGES if is_public else None,
            "deterministic": True,
        },
        "deployment_policy": (
            "public_deployable_curated_sample"
            if is_public
            else "competition_local_only_do_not_publicly_deploy"
        ),
    }
    claim_prefix = (
        "这是公开精选样本：七句各按时间序列确定性等距选取最多八条，"
        "不包含完整 569 条研究语料。"
        if is_public
        else "这是本届竞赛／本地核验使用的完整题名索引研究语料，"
        "不得作为通用开放数据包公开部署。"
    )

    return {
        "schema_version": "1.1.0",
        "title": (
            "《经史入题》七句题名证据校样台 · 公开精选样本"
            if is_public
            else "《经史入题》七句题名证据校样台 · 竞赛完整语料"
        ),
        "snapshot_date": "2026-07-30",
        "year_range": [1833, 1949],
        "scope": "newspaper_article_title_and_index_metadata",
        "release": release,
        "claim_boundary": (
            f"{claim_prefix}"
            "本数据只收录由题名字符串或已登记历史异体字直接支持的候选关系。"
            "它不是报刊正文、原页或全国总体样本；原页未核验时不得推断作者意图。"
        ),
        "annotation_boundary": (
            "浏览器本地标注是研究工作记录，不自动等同于双人盲标金标准。"
            "只有独立标注、仲裁和版本冻结完成后才能升级为reuse_verified。"
        ),
        "independent_verification": {
            "provider": independent_summary["provider"],
            "provider_independent_from_npi": independent_summary[
                "provider_independent_from_npi"
            ],
            "external_issue_count": independent_summary[
                "external_issue_count"
            ],
            "mapped_candidate_record_count": independent_summary[
                "mapped_candidate_record_count"
            ],
            "issue_metadata_corroborated_count": independent_summary[
                "issue_metadata_corroborated_count"
            ],
            "page_content_pending_human_transcription_count": independent_summary[
                "page_content_corroborated_pending_human_transcription_count"
            ],
            "page_field_conflict_or_ambiguity_count": independent_summary[
                "page_field_conflict_or_ambiguity_count"
            ],
            "bibliographic_verified_count": 0,
            "page_verified_count": 0,
            "public_or_current_release_mapped_record_count": len(
                {item["record_id"] for item in released_independent}
            ),
            "strict_non_upgrade_rule": independent_summary[
                "strict_non_upgrade_rule"
            ],
        },
        "stats": {
            "all_candidate_records": summary["unique_bibliographic_records"],
            "strong_unique_records": len(released_records),
            "strong_relation_edges": len(released_edges),
            "research_strong_unique_records": research_record_count,
            "research_strong_relation_edges": research_edge_count,
            "api_fuzzy_only_records": summary["api_fuzzy_only_record_count"],
            "independent_issue_corroborated_records": len(
                {item["record_id"] for item in released_independent}
            ),
            "research_independent_issue_corroborated_records": (
                independent_summary["issue_metadata_corroborated_count"]
            ),
            "phrase_count": len(phrases),
        },
        "phrases": phrases,
    }


def update_source_manifest(
    payload: dict[str, Any],
    output_path: Path,
) -> None:
    manifest = json.loads(SOURCE_MANIFEST.read_text(encoding="utf-8"))
    mode = payload["release"]["mode"]
    is_public = mode == PUBLIC_MODE
    output_role = (
        "seven_phrase_curated_public_sample"
        if is_public
        else "seven_phrase_full_competition_corpus"
    )
    output_entry = {
        "role": output_role,
        "path": output_path.name,
        "sha256": sha256_file(output_path),
        "release_mode": mode,
        "relation_edges": payload["stats"]["strong_relation_edges"],
        "unique_records": payload["stats"]["strong_unique_records"],
        "full_research_corpus": not is_public,
    }
    manifest["schema_version"] = "1.1.0"
    manifest["release"] = {
        **payload["release"],
        "source_bundle_contains_same_payload": True,
        "full_research_corpus_emitted": not is_public,
    }
    manifest["research_universe_counts"] = {
        "strong_relation_edges": payload["stats"]["research_strong_relation_edges"],
        "strong_unique_records": payload["stats"]["research_strong_unique_records"],
    }
    manifest["public_outputs"] = [output_entry] if is_public else []
    manifest["competition_outputs"] = [] if is_public else [output_entry]
    manifest["withheld_outputs"] = (
        [
            {
                "role": "seven_phrase_full_competition_corpus",
                "path": COMPETITION_OUTPUT.name,
                "emitted": False,
                "reason": (
                    "Public mode exposes only a deterministic curated sample; "
                    "the complete competition corpus is not a public artifact."
                ),
                "strong_relation_edges": payload["stats"][
                    "research_strong_relation_edges"
                ],
                "strong_unique_records": payload["stats"][
                    "research_strong_unique_records"
                ],
            }
        ]
        if is_public
        else []
    )
    manifest["research_outputs"] = [
        {
            "role": "frozen_descriptive_analysis",
            "path": "research/jingshi_rubao/data/analysis/descriptive_analysis.json",
            "sha256": sha256_file(ANALYSIS),
            "publicly_emitted": False,
        },
        {
            "role": "independent_bibliographic_verification",
            "path": (
                "research/jingshi_rubao/data/verification/"
                "independent_bibliography_results.json"
            ),
            "sha256": sha256_file(INDEPENDENT_VERIFICATION),
            "publicly_emitted": False,
            "strict_bibliographic_verified": 0,
            "strict_page_verified": 0,
        },
    ]
    independent = payload["independent_verification"]
    manifest["auxiliary_sources"] = [
        {
            "provider": independent["provider"],
            "role": "independent_issue_level_corroboration",
            "collection_url": "https://archive.org/details/liangyou_magazine",
            "external_issue_count": independent["external_issue_count"],
            "mapped_candidate_record_count": independent[
                "mapped_candidate_record_count"
            ],
            "issue_metadata_corroborated_count": independent[
                "issue_metadata_corroborated_count"
            ],
            "page_content_pending_human_transcription_count": independent[
                "page_content_pending_human_transcription_count"
            ],
            "page_field_conflict_or_ambiguity_count": independent[
                "page_field_conflict_or_ambiguity_count"
            ],
            "bibliographic_verified_count": 0,
            "page_verified_count": 0,
            "public_asset_policy": "link_only_no_scan_rehosting",
        }
    ]
    SOURCE_MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def write_release(payload: dict[str, Any]) -> Path:
    mode = payload["release"]["mode"]
    serialized = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    SOURCE_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    PUBLIC_SAMPLE_OUTPUT.parent.mkdir(parents=True, exist_ok=True)

    # Remove the opposite-mode artifact so a stale full corpus cannot leak
    # into a later public build.
    for stale in (PUBLIC_SAMPLE_OUTPUT, COMPETITION_OUTPUT):
        if stale.exists():
            stale.unlink()

    output_path = (
        PUBLIC_SAMPLE_OUTPUT if mode == PUBLIC_MODE else COMPETITION_OUTPUT
    )
    SOURCE_OUTPUT.write_text(serialized, encoding="utf-8")
    output_path.write_text(serialized, encoding="utf-8")
    update_source_manifest(payload, output_path)
    return output_path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--mode",
        choices=sorted(VALID_RELEASE_MODES),
        default=None,
        help=(
            f"Release mode. Defaults to ${RELEASE_MODE_ENV}, then to the "
            "rights-safe public mode."
        ),
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    mode = resolve_release_mode(args.mode)
    payload = build_payload(mode)
    public_output = write_release(payload)
    print(
        json.dumps(
            {
                "release_mode": mode,
                "source_output": str(SOURCE_OUTPUT),
                "release_output": str(public_output),
                "phrase_count": len(payload["phrases"]),
                "relation_edges": payload["stats"]["strong_relation_edges"],
                "unique_records": payload["stats"]["strong_unique_records"],
                "full_research_corpus_emitted": mode == COMPETITION_MODE,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

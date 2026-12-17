#!/usr/bin/env python3
"""Validate rights-safe workbench artifacts before they are used or deployed."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from typing import Any

import build_workbench as builder


ROOT = Path(__file__).resolve().parents[1]


class ReleaseValidationError(RuntimeError):
    """Raised when a workbench release violates its declared mode."""


def load_json(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ReleaseValidationError(f"Cannot read valid JSON: {path}") from error
    if not isinstance(payload, dict):
        raise ReleaseValidationError(f"Expected a JSON object: {path}")
    return payload


def payload_edges(payload: dict[str, Any]) -> list[dict[str, Any]]:
    phrases = payload.get("phrases")
    if not isinstance(phrases, list):
        raise ReleaseValidationError("Workbench payload has no phrase list")
    edges: list[dict[str, Any]] = []
    for phrase in phrases:
        if not isinstance(phrase, dict) or not isinstance(phrase.get("records"), list):
            raise ReleaseValidationError("Workbench phrase has no record list")
        edges.extend(phrase["records"])
    return edges


def validate_payload(payload: dict[str, Any], expected_mode: str) -> dict[str, int]:
    mode = builder.resolve_release_mode(expected_mode)
    release = payload.get("release")
    stats = payload.get("stats")
    phrases = payload.get("phrases")
    if not isinstance(release, dict) or not isinstance(stats, dict):
        raise ReleaseValidationError("Workbench payload lacks release metadata or stats")
    if release.get("mode") != mode:
        raise ReleaseValidationError(
            f"Payload mode {release.get('mode')!r} does not match {mode!r}"
        )
    if not isinstance(phrases, list) or len(phrases) != 7:
        raise ReleaseValidationError("Workbench payload must contain exactly seven phrases")

    edges = payload_edges(payload)
    edge_ids = [item.get("edge_id") for item in edges]
    unique_records = {item.get("record_id") for item in edges}
    if None in edge_ids or len(set(edge_ids)) != len(edge_ids):
        raise ReleaseValidationError("Released edge identifiers are missing or duplicated")
    if None in unique_records:
        raise ReleaseValidationError("Released record identifiers are missing")
    if stats.get("strong_relation_edges") != len(edges):
        raise ReleaseValidationError("Released relation count does not match payload contents")
    if stats.get("strong_unique_records") != len(unique_records):
        raise ReleaseValidationError("Released unique-record count does not match contents")

    research_edges = stats.get("research_strong_relation_edges")
    research_records = stats.get("research_strong_unique_records")
    if not isinstance(research_edges, int) or not isinstance(research_records, int):
        raise ReleaseValidationError("Research-universe counts are missing")

    independent = payload.get("independent_verification")
    if not isinstance(independent, dict):
        raise ReleaseValidationError(
            "Independent verification summary is missing"
        )
    if (
        independent.get("issue_metadata_corroborated_count") != 9
        or independent.get("bibliographic_verified_count") != 0
        or independent.get("page_verified_count") != 0
    ):
        raise ReleaseValidationError(
            "Independent verification boundary is missing or unsafe"
        )
    independent_edges = [
        item for item in edges if item.get("independent_evidence")
    ]
    for item in independent_edges:
        evidence = item["independent_evidence"]
        if (
            evidence.get("bibliographic_verified") is not False
            or evidence.get("page_verified") is not False
            or evidence.get("issue_metadata_corroborated") is not True
        ):
            raise ReleaseValidationError(
                "Independent issue evidence was incorrectly upgraded"
            )
    independent_records = {
        item["record_id"] for item in independent_edges
    }
    if stats.get("independent_issue_corroborated_records") != len(
        independent_records
    ):
        raise ReleaseValidationError(
            "Independent evidence count does not match payload contents"
        )
    if (
        independent.get("public_or_current_release_mapped_record_count")
        != len(independent_records)
    ):
        raise ReleaseValidationError(
            "Independent release count does not match payload contents"
        )

    for phrase in phrases:
        records = phrase["records"]
        counts = phrase.get("counts")
        if not isinstance(counts, dict):
            raise ReleaseValidationError("Phrase counts are missing")
        if counts.get("strong_edges") != len(records):
            raise ReleaseValidationError(
                f"Phrase count mismatch: {phrase.get('query_phrase')}"
            )
        if not isinstance(counts.get("research_strong_edges"), int):
            raise ReleaseValidationError(
                f"Phrase research count missing: {phrase.get('query_phrase')}"
            )

    if mode == builder.PUBLIC_MODE:
        if release.get("is_curated_public_sample") is not True:
            raise ReleaseValidationError("Public payload is not marked as curated")
        if "公开精选样本" not in str(release.get("dataset_label", "")):
            raise ReleaseValidationError("Public payload lacks a clear curated-sample label")
        if release.get("download_path") != "/curated-research-sample.json":
            raise ReleaseValidationError("Public payload points to an unsafe download path")
        if len(edges) > builder.PUBLIC_SAMPLE_MAX_EDGES:
            raise ReleaseValidationError(
                f"Public sample has {len(edges)} edges; "
                f"limit is {builder.PUBLIC_SAMPLE_MAX_EDGES}"
            )
        for phrase in phrases:
            if len(phrase["records"]) > builder.PUBLIC_SAMPLE_PER_PHRASE:
                raise ReleaseValidationError(
                    f"Public phrase {phrase.get('query_phrase')} exceeds "
                    f"{builder.PUBLIC_SAMPLE_PER_PHRASE} records"
                )
        if len(edges) >= research_edges or len(unique_records) >= research_records:
            raise ReleaseValidationError(
                "Public payload is not smaller than the full research corpus"
            )
    else:
        if release.get("is_curated_public_sample") is not False:
            raise ReleaseValidationError("Competition payload is incorrectly curated")
        if release.get("download_path") != "/research-corpus.json":
            raise ReleaseValidationError("Competition payload points to the wrong corpus")
        if len(edges) != research_edges or len(unique_records) != research_records:
            raise ReleaseValidationError(
                "Competition payload does not contain the frozen full corpus"
            )
        if release.get("deployment_policy") != (
            "competition_local_only_do_not_publicly_deploy"
        ):
            raise ReleaseValidationError(
                "Competition payload lacks the do-not-publicly-deploy policy"
            )

    return {
        "relation_edges": len(edges),
        "unique_records": len(unique_records),
        "phrases": len(phrases),
    }


def assert_same_bytes(first: Path, second: Path) -> None:
    if first.read_bytes() != second.read_bytes():
        raise ReleaseValidationError(
            f"Release payloads differ: {first.relative_to(first.parents[2])} "
            f"and {second.relative_to(second.parents[2])}"
        )


def validate_manifest(
    manifest: dict[str, Any],
    mode: str,
    expected_filename: str,
) -> None:
    release = manifest.get("release")
    if not isinstance(release, dict) or release.get("mode") != mode:
        raise ReleaseValidationError("Source manifest release mode is missing or stale")
    if mode == builder.PUBLIC_MODE:
        if release.get("full_research_corpus_emitted") is not False:
            raise ReleaseValidationError("Manifest says the full corpus was publicly emitted")
        if manifest.get("competition_outputs"):
            raise ReleaseValidationError(
                "Public manifest unexpectedly exposes competition outputs"
            )
        outputs = manifest.get("public_outputs")
    else:
        if release.get("full_research_corpus_emitted") is not True:
            raise ReleaseValidationError(
                "Competition manifest does not declare its full-corpus artifact"
            )
        if manifest.get("public_outputs"):
            raise ReleaseValidationError(
                "Competition/local manifest must not describe its corpus as public"
            )
        outputs = manifest.get("competition_outputs")
    if not isinstance(outputs, list) or len(outputs) != 1:
        raise ReleaseValidationError("Manifest must describe exactly one mode output")
    if outputs[0].get("path") != expected_filename:
        raise ReleaseValidationError("Manifest output filename is stale")
    auxiliary = manifest.get("auxiliary_sources")
    if not isinstance(auxiliary, list) or len(auxiliary) != 1:
        raise ReleaseValidationError(
            "Manifest must disclose the independent auxiliary source"
        )
    evidence = auxiliary[0]
    if (
        evidence.get("provider") != "Internet Archive"
        or evidence.get("issue_metadata_corroborated_count") != 9
        or evidence.get("bibliographic_verified_count") != 0
        or evidence.get("page_verified_count") != 0
        or evidence.get("public_asset_policy")
        != "link_only_no_scan_rehosting"
    ):
        raise ReleaseValidationError(
            "Manifest independent-evidence boundary is stale or unsafe"
        )


def validate_release_tree(
    root: Path,
    expected_mode: str,
    dist: Path | None = None,
) -> dict[str, int]:
    mode = builder.resolve_release_mode(expected_mode)
    source_payload = root / "src/data/workbench.json"
    public_dir = root / "public"
    full_file = public_dir / builder.COMPETITION_OUTPUT.name
    sample_file = public_dir / builder.PUBLIC_SAMPLE_OUTPUT.name
    manifest_file = public_dir / builder.SOURCE_MANIFEST.name
    expected_file = sample_file if mode == builder.PUBLIC_MODE else full_file
    forbidden_file = full_file if mode == builder.PUBLIC_MODE else sample_file

    if forbidden_file.exists():
        raise ReleaseValidationError(
            f"Opposite-mode artifact must not exist: {forbidden_file}"
        )
    if not expected_file.is_file():
        raise ReleaseValidationError(f"Expected release artifact is missing: {expected_file}")

    counts = validate_payload(load_json(source_payload), mode)
    validate_payload(load_json(expected_file), mode)
    assert_same_bytes(source_payload, expected_file)
    validate_manifest(load_json(manifest_file), mode, expected_file.name)

    if mode == builder.PUBLIC_MODE:
        leaked = list(public_dir.rglob(builder.COMPETITION_OUTPUT.name))
        if leaked:
            raise ReleaseValidationError(
                f"Full research corpus leaked into public tree: {leaked[0]}"
            )

    if dist is not None:
        dist_root = dist if dist.is_absolute() else root / dist
        for required_name in (
            "index.html",
            "workbench.html",
            "rights.html",
            "favicon.svg",
            "_headers",
        ):
            if not (dist_root / required_name).is_file():
                raise ReleaseValidationError(
                    f"Built public surface is missing: {required_name}"
                )
        dist_expected = dist_root / expected_file.name
        dist_forbidden = dist_root / forbidden_file.name
        if not dist_expected.is_file():
            raise ReleaseValidationError(
                f"Built release artifact is missing: {dist_expected}"
            )
        if dist_forbidden.exists():
            raise ReleaseValidationError(
                f"Opposite-mode artifact leaked into build: {dist_forbidden}"
            )
        validate_payload(load_json(dist_expected), mode)
        assert_same_bytes(expected_file, dist_expected)
        validate_manifest(
            load_json(dist_root / manifest_file.name),
            mode,
            expected_file.name,
        )
        if mode == builder.PUBLIC_MODE:
            leaked = list(dist_root.rglob(builder.COMPETITION_OUTPUT.name))
            if leaked:
                raise ReleaseValidationError(
                    f"Full research corpus leaked into dist: {leaked[0]}"
                )

    return counts


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--mode",
        choices=sorted(builder.VALID_RELEASE_MODES),
        default=os.environ.get(builder.RELEASE_MODE_ENV, builder.PUBLIC_MODE),
    )
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument(
        "--dist",
        type=Path,
        default=None,
        help="Optionally validate the completed Vite output directory.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    counts = validate_release_tree(args.root.resolve(), args.mode, args.dist)
    print(
        json.dumps(
            {
                "release_mode": args.mode,
                "status": "valid",
                **counts,
                "dist_validated": args.dist is not None,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

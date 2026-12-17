#!/usr/bin/env python3
"""Build the public pilot exhibit from the fixed research corpus.

The selectors are intentionally explicit. A missing item fails the build
instead of being silently replaced by a different historical record.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
WORKSPACE = ROOT.parent
CORPUS = (
    WORKSPACE
    / "research/jingshi_rubao/data/derived/preferred/title_reuse_preferred_corpus.json"
)
PHRASE_REGISTRY = (
    WORKSPACE / "research/jingshi_rubao/config/phrase_registry.verified.json"
)
SNAPSHOT_INDEX = (
    WORKSPACE / "research/jingshi_rubao/data/snapshot_index_2026-07-30.json"
)
OUTPUT = ROOT / "src/data/exhibit.json"
MANIFEST_OUTPUT = ROOT / "public/source-manifest.json"

SELECTORS = [
    {
        "year": 1898,
        "magazine": "万国公报",
        "title": "中朝政典：自强不息",
        "editorial_note": "晚清政论题名",
    },
    {
        "year": 1900,
        "magazine": "皇朝经济报",
        "title": "甄別經：天行健君子以自彊不息",
        "editorial_note": "异体字进入铅字",
    },
    {
        "year": 1916,
        "magazine": "中华童子界",
        "title": "读者成绩:自强不息说",
        "editorial_note": "从经义走向教育",
    },
    {
        "year": 1920,
        "magazine": "清华周刊",
        "title": "自强不息,厚德载物:[题词]",
        "editorial_note": "成为机构题词",
    },
    {
        "year": 1929,
        "magazine": "御侮宣传报",
        "title": "自強不息：[題詞]",
        "editorial_note": "进入御侮语境",
    },
    {
        "year": 1935,
        "magazine": "防空杂志(南京)",
        "title": "自强不息:[题词]",
        "editorial_note": "与防空动员并置",
    },
    {
        "year": 1938,
        "magazine": "中国社会",
        "title": "儒家学说与抗战精神:八.“天行健,君子以自强不息”",
        "editorial_note": "题名直接连接抗战",
    },
    {
        "year": 1949,
        "magazine": "工程界",
        "title": "自力更生,自强不息,发展生产,繁荣经济:大连工展和天津工展",
        "editorial_note": "嵌入生产与建设",
    },
]


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    corpus = json.loads(CORPUS.read_text(encoding="utf-8"))
    registry = json.loads(PHRASE_REGISTRY.read_text(encoding="utf-8"))
    source_record = next(
        (
            record
            for record in registry["records"]
            if record.get("query_phrase") == "自强不息"
        ),
        None,
    )
    if source_record is None:
        raise SystemExit("Verified phrase registry lacks 自强不息")
    if (
        source_record.get("source_verification_status")
        != "verified_immutable_open_text_revision"
    ):
        raise SystemExit("自强不息 does not have an immutable source-text witness")

    records = []
    for sequence, selector in enumerate(SELECTORS, start=1):
        matches = [
            record
            for record in corpus
            if record.get("year") == selector["year"]
            and record.get("magazine") == selector["magazine"]
            and record.get("title") == selector["title"]
        ]
        if len(matches) != 1:
            raise SystemExit(
                f"Selector must resolve exactly once, got {len(matches)}: {selector}"
            )
        source = matches[0]
        phrase_match = next(
            (
                match
                for match in source.get("matches", [])
                if match.get("query_phrase") == "自强不息"
            ),
            None,
        )
        if phrase_match is None:
            raise SystemExit(f"Selected record lacks 自强不息 match: {selector}")
        records.append(
            {
                "sequence": sequence,
                "record_id": source["record_id"],
                "year": source["year"],
                "magazine": source["magazine"],
                "title": source["title"],
                "authors": source.get("authors") or [],
                "volume": source.get("volume") or "",
                "issue": source.get("issue") or "",
                "page": source.get("page") or "",
                "match_type": phrase_match.get("match_type"),
                "editorial_note": selector["editorial_note"],
                "evidence_scope": "article_title_and_index_metadata",
                "verification_status": "candidate_not_original_page_verified",
                "source_dataset": "全国报刊索引开放数据接口",
            }
        )

    payload = {
        "schema_version": "1.0.0",
        "title": "一句话的铅字旅行",
        "phrase": "自强不息",
        "source_context": source_record["canonical_source_context"],
        "source_context_original": source_record["canonical_source_context_original"],
        "source_work": source_record["canonical_source_work"],
        "source_section": source_record["canonical_source_section"],
        "source_work_uri": source_record["shl_work_identity"]["uri"],
        "source_work_alignment": source_record["shl_work_identity"]["status"],
        "source_phrase_witness": {
            "status": source_record["source_verification_status"],
            "provider": source_record["source_evidence"]["provider"],
            "permanent_url": source_record["source_evidence"]["permanent_url"],
            "revision_id": source_record["source_evidence"]["revision_id"],
            "revision_timestamp": source_record["source_evidence"][
                "revision_timestamp"
            ],
            "locator": source_record["source_evidence"]["locator"],
            "quote_original": source_record["source_evidence"]["quote_original"],
            "quote_sha256": source_record["source_evidence"]["quote_sha256"],
            "relation": source_record["relation_to_source"],
        },
        "candidate_pool": {
            "string_supported_phrase_links": 243,
            "note": "接口候选中由原短语或已登记历史异体字直接支持的关系数；非总体流行率。",
        },
        "claim_boundary": (
            "展览记录是全国报刊索引中的题名与书目候选。除非另行标注，"
            "它们尚未核对报刊原页，也不是正文引用证据。"
        ),
        "records": records,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    manifest = {
        "schema_version": "1.0.0",
        "snapshot_date": "2026-07-30",
        "public_exhibit": "一句话的铅字旅行",
        "selected_record_count": len(records),
        "credential_persisted": False,
        "browser_api_requests": False,
        "claim_scope": {
            "classical_source": "immutable_public_text_revision",
            "work_identity": "shanghai_library_work_catalog",
            "newspaper_records": "title_and_index_metadata_only",
            "original_pages": "not_yet_verified",
        },
        "inputs": [
            {
                "role": "derived_newspaper_title_corpus",
                "path": str(CORPUS.relative_to(WORKSPACE)),
                "sha256": sha256_file(CORPUS),
            },
            {
                "role": "verified_classical_phrase_registry",
                "path": str(PHRASE_REGISTRY.relative_to(WORKSPACE)),
                "sha256": sha256_file(PHRASE_REGISTRY),
            },
            {
                "role": "raw_snapshot_index",
                "path": str(SNAPSHOT_INDEX.relative_to(WORKSPACE)),
                "sha256": sha256_file(SNAPSHOT_INDEX),
            },
        ],
    }
    MANIFEST_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_OUTPUT.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "output": str(OUTPUT),
                "manifest": str(MANIFEST_OUTPUT),
                "record_count": len(records),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

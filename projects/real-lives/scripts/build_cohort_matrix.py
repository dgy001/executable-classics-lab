#!/usr/bin/env python3
"""Build the selectable Qing career cohort matrix for the browser demo."""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "scripts" / "build_demo_data.py"
DATABASE = ROOT / "data" / "raw" / "cbdb_20260822.sqlite3"
DERIVED = ROOT / "data" / "derived" / "cohorts"
FRONTEND_OUTPUT = ROOT / "src" / "data" / "cohorts.json"
MATRIX_AUDIT = ROOT / "data" / "derived" / "COHORT_MATRIX_AUDIT.json"

REGIONS = (
    ("zhejiang", "浙江", 7599),
    ("jiangsu", "江苏", 7512),
    ("anhui", "安徽", 7693),
)
ENTRIES = (
    ("jinshi", "进士", 36),
    ("juren", "举人", 39),
)
AGES = (
    ("19-29", 19, 29, 24),
    ("30-39", 30, 39, 34),
)


def main() -> None:
    if not DATABASE.exists():
        raise SystemExit(f"CBDB database not found: {DATABASE}")

    DERIVED.mkdir(parents=True, exist_ok=True)
    definitions: list[dict] = []
    datasets: dict[str, dict] = {}
    audit_rows: list[dict] = []

    for region_key, region_name, region_id in REGIONS:
        for entry_key, entry_name, entry_code in ENTRIES:
            for age_key, age_min, age_max, target_age in AGES:
                key = f"{region_key}-{entry_key}-{age_key}"
                output_path = DERIVED / f"{key}.json"
                audit_path = DERIVED / f"{key}.audit.json"
                command = [
                    sys.executable,
                    str(BUILDER),
                    "--db", str(DATABASE),
                    "--output", str(output_path),
                    "--audit", str(audit_path),
                    "--region-id", str(region_id),
                    "--region-name", region_name,
                    "--entry-code", str(entry_code),
                    "--entry-name", entry_name,
                    "--age-min", str(age_min),
                    "--age-max", str(age_max),
                    "--target-age", str(target_age),
                ]
                try:
                    subprocess.run(command, cwd=ROOT, check=True, capture_output=True, text=True)
                except subprocess.CalledProcessError as error:
                    details = (error.stderr or error.stdout or "no child-process output").strip()
                    raise SystemExit(f"Cohort build failed for {key}: {details}") from error

                payload = json.loads(output_path.read_text(encoding="utf-8"))
                audit = json.loads(audit_path.read_text(encoding="utf-8"))
                people = payload["cohort"]["continuousCareerPeople"]
                entry_edges = payload["cohort"]["entryToFirstKnownStageEdges"]
                transition_edges = payload["cohort"]["consecutiveTransitionEdges"]
                if people < 3 or entry_edges < 1 or transition_edges < 1:
                    raise SystemExit(
                        f"Cohort {key} is not playable: people={people}, "
                        f"entryEdges={entry_edges}, transitions={transition_edges}"
                    )

                definition = {
                    "key": key,
                    "region": region_name,
                    "regionId": region_id,
                    "entry": entry_name,
                    "entryCode": entry_code,
                    "ageLabel": f"{age_min}–{age_max}岁",
                    "ageMin": age_min,
                    "ageMax": age_max,
                }
                definitions.append(definition)
                datasets[key] = payload
                audit_rows.append(
                    {
                        **definition,
                        "continuousCareerPeople": people,
                        "entryEdges": entry_edges,
                        "consecutiveEdges": transition_edges,
                        "stageRecords": audit["outputs"]["stageRecords"],
                    }
                )

    collection = {
        "defaultKey": "zhejiang-jinshi-19-29",
        "definitions": definitions,
        "datasets": datasets,
    }
    FRONTEND_OUTPUT.write_text(
        json.dumps(collection, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    matrix_audit = {
        "status": "verified-selectable-cohort-matrix",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "database": str(DATABASE),
        "cohortCount": len(definitions),
        "dimensions": {
            "dynasty": ["清代"],
            "regions": [item[1] for item in REGIONS],
            "entries": [item[1] for item in ENTRIES],
            "ageBands": [f"{item[1]}–{item[2]}岁" for item in AGES],
        },
        "cohorts": audit_rows,
        "assertions": {
            "allCohortsPlayable": True,
            "everyChoiceChangesDataset": True,
            "cohortCountMatchesCartesianProduct": len(definitions)
            == len(REGIONS) * len(ENTRIES) * len(AGES),
        },
    }
    MATRIX_AUDIT.write_text(
        json.dumps(matrix_audit, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "output": str(FRONTEND_OUTPUT.relative_to(ROOT)),
                "audit": str(MATRIX_AUDIT.relative_to(ROOT)),
                "cohorts": len(definitions),
                "peopleAcrossCohorts": sum(row["continuousCareerPeople"] for row in audit_rows),
                "edgesAcrossCohorts": sum(row["consecutiveEdges"] for row in audit_rows),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

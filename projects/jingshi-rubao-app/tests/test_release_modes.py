from __future__ import annotations

import copy
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path


APP_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP_ROOT / "scripts"))

import build_workbench as builder  # noqa: E402
import validate_release as validator  # noqa: E402


def canonical_bytes(payload: dict) -> bytes:
    return (
        json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        + "\n"
    ).encode("utf-8")


def refresh_released_counts(payload: dict) -> None:
    edges = [
        record
        for phrase in payload["phrases"]
        for record in phrase["records"]
    ]
    payload["stats"]["strong_relation_edges"] = len(edges)
    payload["stats"]["strong_unique_records"] = len(
        {record["record_id"] for record in edges}
    )
    for phrase in payload["phrases"]:
        phrase["counts"]["strong_edges"] = len(phrase["records"])


class WorkbenchReleaseModeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.public_payload = json.loads(
            builder.PUBLIC_SAMPLE_OUTPUT.read_text(encoding="utf-8")
        )
        cls.research_inputs_available = all(
            path.is_file()
            for path in (
                builder.CORPUS,
                builder.CORPUS_SUMMARY,
                builder.PHRASE_REGISTRY,
                builder.INDEPENDENT_VERIFICATION,
            )
        )
        cls.competition_payload = None
        if cls.research_inputs_available:
            cls.competition_payload = builder.build_payload(
                builder.COMPETITION_MODE
            )

    def test_public_sample_is_deterministic_balanced_and_bounded(self) -> None:
        first = canonical_bytes(self.public_payload)
        if self.research_inputs_available:
            second = canonical_bytes(
                builder.build_payload(builder.PUBLIC_MODE)
            )
            self.assertEqual(
                hashlib.sha256(first).hexdigest(),
                hashlib.sha256(second).hexdigest(),
            )

        phrase_counts = {
            phrase["query_phrase"]: len(phrase["records"])
            for phrase in self.public_payload["phrases"]
        }
        self.assertEqual(
            phrase_counts,
            {
                "自强不息": 8,
                "厚德载物": 5,
                "天下为公": 8,
                "实事求是": 8,
                "民为邦本": 8,
                "任重道远": 8,
                "格物致知": 8,
            },
        )
        self.assertEqual(sum(phrase_counts.values()), 53)
        self.assertLessEqual(
            sum(phrase_counts.values()),
            builder.PUBLIC_SAMPLE_MAX_EDGES,
        )
        self.assertTrue(
            all(
                count <= builder.PUBLIC_SAMPLE_PER_PHRASE
                for count in phrase_counts.values()
            )
        )

        if self.research_inputs_available:
            full_by_slug = {
                phrase["slug"]: phrase
                for phrase in self.competition_payload["phrases"]
            }
            for sampled in self.public_payload["phrases"]:
                full_records = full_by_slug[sampled["slug"]]["records"]
                self.assertEqual(
                    sampled["records"][0]["edge_id"],
                    full_records[0]["edge_id"],
                )
                self.assertEqual(
                    sampled["records"][-1]["edge_id"],
                    full_records[-1]["edge_id"],
                )

        counts = validator.validate_payload(self.public_payload, builder.PUBLIC_MODE)
        self.assertEqual(counts["relation_edges"], 53)
        self.assertEqual(counts["unique_records"], 53)
        public_independent = [
            record
            for phrase in self.public_payload["phrases"]
            for record in phrase["records"]
            if record["independent_evidence"]
        ]
        self.assertEqual(
            {record["record_id"] for record in public_independent},
            {"npi-title-91cc894008e03717"},
        )
        self.assertTrue(
            all(
                record["independent_evidence"]["bibliographic_verified"]
                is False
                and record["independent_evidence"]["page_verified"] is False
                for record in public_independent
            )
        )

    def test_competition_mode_retains_full_frozen_corpus(self) -> None:
        if not self.research_inputs_available:
            self.skipTest(
                "competition corpus intentionally absent from anonymous source"
            )
        counts = validator.validate_payload(
            self.competition_payload,
            builder.COMPETITION_MODE,
        )
        self.assertEqual(counts["relation_edges"], 572)
        self.assertEqual(counts["unique_records"], 569)
        self.assertEqual(
            self.competition_payload["release"]["deployment_policy"],
            "competition_local_only_do_not_publicly_deploy",
        )
        competition_independent = {
            record["record_id"]
            for phrase in self.competition_payload["phrases"]
            for record in phrase["records"]
            if record["independent_evidence"]
        }
        self.assertEqual(len(competition_independent), 9)
        self.assertEqual(
            self.competition_payload["independent_verification"][
                "bibliographic_verified_count"
            ],
            0,
        )
        self.assertEqual(
            self.competition_payload["independent_verification"][
                "page_verified_count"
            ],
            0,
        )

    def test_validator_rejects_independent_evidence_upgrade(self) -> None:
        payload = copy.deepcopy(self.public_payload)
        record = next(
            record
            for phrase in payload["phrases"]
            for record in phrase["records"]
            if record["independent_evidence"]
        )
        record["independent_evidence"]["bibliographic_verified"] = True
        with self.assertRaisesRegex(
            validator.ReleaseValidationError,
            "incorrectly upgraded",
        ):
            validator.validate_payload(payload, builder.PUBLIC_MODE)

    def test_public_validator_rejects_phrase_over_limit(self) -> None:
        payload = copy.deepcopy(self.public_payload)
        extra = copy.deepcopy(payload["phrases"][0]["records"][0])
        extra["edge_id"] = f"{extra['edge_id']}-overflow"
        extra["record_id"] = f"{extra['record_id']}-overflow"
        payload["phrases"][0]["records"].append(extra)
        refresh_released_counts(payload)

        with self.assertRaisesRegex(
            validator.ReleaseValidationError,
            "exceeds 8 records",
        ):
            validator.validate_payload(payload, builder.PUBLIC_MODE)

    def test_public_tree_rejects_full_corpus_filename(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source_dir = root / "src/data"
            public_dir = root / "public"
            source_dir.mkdir(parents=True)
            public_dir.mkdir(parents=True)
            serialized = (
                json.dumps(self.public_payload, ensure_ascii=False, indent=2) + "\n"
            )
            (source_dir / "workbench.json").write_text(serialized, encoding="utf-8")
            (public_dir / builder.PUBLIC_SAMPLE_OUTPUT.name).write_text(
                serialized,
                encoding="utf-8",
            )
            (public_dir / "source-manifest.json").write_text(
                json.dumps(
                    {
                        "release": {
                            "mode": "public",
                            "full_research_corpus_emitted": False,
                        },
                        "public_outputs": [
                            {"path": builder.PUBLIC_SAMPLE_OUTPUT.name}
                        ],
                        "competition_outputs": [],
                    }
                ),
                encoding="utf-8",
            )
            (public_dir / builder.COMPETITION_OUTPUT.name).write_text(
                "{}\n",
                encoding="utf-8",
            )

            with self.assertRaisesRegex(
                validator.ReleaseValidationError,
                "Opposite-mode artifact",
            ):
                validator.validate_release_tree(root, builder.PUBLIC_MODE)

    def test_public_validator_rejects_full_payload_disguised_as_sample(self) -> None:
        if not self.research_inputs_available:
            self.skipTest(
                "competition corpus intentionally absent from anonymous source"
            )
        payload = copy.deepcopy(self.competition_payload)
        payload["release"] = copy.deepcopy(self.public_payload["release"])
        payload["title"] = self.public_payload["title"]

        with self.assertRaises(validator.ReleaseValidationError):
            validator.validate_payload(payload, builder.PUBLIC_MODE)

    def test_frozen_public_tree_is_self_consistent(self) -> None:
        counts = validator.validate_release_tree(
            APP_ROOT,
            builder.PUBLIC_MODE,
        )
        self.assertEqual(
            counts,
            {
                "relation_edges": 53,
                "unique_records": 53,
                "phrases": 7,
            },
        )


if __name__ == "__main__":
    unittest.main()

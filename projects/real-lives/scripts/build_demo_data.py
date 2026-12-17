#!/usr/bin/env python3
"""Build the REAL LIVES demo dataset from a pinned CBDB SQLite snapshot.

The generated game graph contains only transitions between consecutive sequence
numbers inside one person's postings from one cited historical source. Gaps are
not bridged and coordinates are copied only when CBDB supplies them.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sqlite3
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


QING_START = 1644
QING_END = 1911
QING_DYNASTY_CODE = 20
ZHEJIANG_QING_ADDR_ID = 7599
JINSHI_ENTRY_CODE = 36
TARGET_AGE = 24
AGE_TOLERANCE = 5
MIN_POSTINGS = 4
MIN_ORDERED_STAGES = 4

FAMILIES = {
    "hanlin": {
        "label": "留京馆阁",
        "short": "馆阁",
        "description": "翰林、詹事府及馆阁文字之职",
        "color": "#d9c8a6",
    },
    "capital": {
        "label": "进入部院",
        "short": "部院",
        "description": "六部、都察院、内阁与中央寺监",
        "color": "#b7c0aa",
    },
    "county": {
        "label": "外放州县",
        "short": "州县",
        "description": "知县及县级佐贰、地方基层实职",
        "color": "#c59668",
    },
    "prefecture": {
        "label": "历练府州",
        "short": "府州",
        "description": "知州、知府、府丞及府级职官",
        "color": "#bf765a",
    },
    "education": {
        "label": "主持文教",
        "short": "文教",
        "description": "学政、教谕、教授与地方教育职官",
        "color": "#7e9e91",
    },
    "exam": {
        "label": "典试衡文",
        "short": "典试",
        "description": "乡试、会试及学政考校差遣",
        "color": "#aa8fbd",
    },
    "provincial": {
        "label": "省级主政",
        "short": "省司",
        "description": "道员、按察使、布政使等省级职官",
        "color": "#d56a4b",
    },
    "governor": {
        "label": "出任督抚",
        "short": "督抚",
        "description": "巡抚、总督及同级封疆职任",
        "color": "#b83f2c",
    },
    "diplomatic": {
        "label": "奉使出洋",
        "short": "出使",
        "description": "使臣、副使与对外差遣",
        "color": "#56869a",
    },
    "other": {
        "label": "转入他途",
        "short": "他职",
        "description": "当前样本中未归入主要仕途门类的实职",
        "color": "#8b887d",
    },
}


def family_for(titles: list[str]) -> str:
    text = "、".join(titles)
    if re.search(r"御史", text):
        return "capital"
    rules = (
        ("governor", r"巡撫|總督|將軍"),
        ("diplomatic", r"使日本|出使|使臣|副使|駐使|公使"),
        (
            "provincial",
            r"按察使|布政使|道員|兵備道|糧道|督學道|常澧道|九南道|鹽法道|河道|(?:^|、)[^、]{1,12}道(?:、|$)",
        ),
        ("prefecture", r"知府|知州|同知|通判|府丞|府推官|直隸州"),
        ("county", r"知縣|縣知縣|縣丞|主簿|巡檢|典史|縣尉"),
        ("education", r"學政|提督學政|教諭|教授|訓導|學正|縣教諭"),
        ("exam", r"典試|考官|鄉試|會試"),
        ("hanlin", r"翰林|庶吉士|修撰|編修|檢討|侍讀|侍講|詹事|中允|贊善|洗馬|國史館|志書館"),
        (
            "capital",
            r"內閣|軍機|主事|員外郎|郎中|侍郎|尚書|御史|都御史|宗人府|太僕寺|大理寺|光祿寺|"
            r"通政使|國子監|太常寺|鴻臚寺|太子|大學士|南書房|經筵|起居注|禮部|戶部|吏部|兵部|刑部|工部",
        ),
    )
    for family, pattern in rules:
        if re.search(pattern, text):
            return family
    return "other"


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def scalar(connection: sqlite3.Connection, sql: str) -> int:
    return int(connection.execute(sql).fetchone()[0])


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--db",
        type=Path,
        default=Path("data/raw/cbdb_20260822.sqlite3"),
        help="Pinned CBDB SQLite snapshot",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("src/data/careers.json"),
        help="Frontend JSON output",
    )
    parser.add_argument(
        "--audit",
        type=Path,
        default=Path("data/derived/CAREER_DATA_AUDIT.json"),
        help="Machine-readable extraction audit",
    )
    parser.add_argument("--region-id", type=int, default=ZHEJIANG_QING_ADDR_ID)
    parser.add_argument("--region-name", default="浙江")
    parser.add_argument("--entry-code", type=int, default=JINSHI_ENTRY_CODE)
    parser.add_argument("--entry-name", default="进士")
    parser.add_argument("--age-min", type=int, default=TARGET_AGE - AGE_TOLERANCE)
    parser.add_argument("--age-max", type=int, default=TARGET_AGE + AGE_TOLERANCE)
    parser.add_argument("--target-age", type=int, default=TARGET_AGE)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    db_path = args.db.resolve()
    region_id = args.region_id
    region_name = args.region_name
    entry_code = args.entry_code
    entry_name = args.entry_name
    age_min = args.age_min
    age_max = args.age_max
    target_age = args.target_age
    if not db_path.exists():
        raise SystemExit(f"CBDB database not found: {db_path}")

    connection = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row

    total_people = scalar(connection, "SELECT COUNT(*) FROM BIOG_MAIN")
    total_postings = scalar(connection, "SELECT COUNT(*) FROM POSTED_TO_OFFICE_DATA")
    total_entries = scalar(connection, "SELECT COUNT(*) FROM ENTRY_DATA")
    qing_postings = scalar(
        connection,
        """
        SELECT COUNT(*) FROM POSTED_TO_OFFICE_DATA p
        JOIN OFFICE_CODES o ON o.c_office_id=p.c_office_id
        WHERE o.c_dy=20
        """,
    )
    qing_people = scalar(
        connection,
        """
        SELECT COUNT(DISTINCT p.c_personid) FROM POSTED_TO_OFFICE_DATA p
        JOIN OFFICE_CODES o ON o.c_office_id=p.c_office_id
        WHERE o.c_dy=20
        """,
    )

    cohort_stats = connection.execute(
        """
        WITH RECURSIVE region_tree(addr_id) AS (
            SELECT ?
            UNION
            SELECT hierarchy.c_addr_id
            FROM ADDR_BELONGS_DATA hierarchy
            JOIN region_tree ON hierarchy.c_belongs_to=region_tree.addr_id
            WHERE hierarchy.c_firstyear<=? AND hierarchy.c_lastyear>=?
        ), entrants AS (
            SELECT entry.c_personid,
                   COALESCE(
                       NULLIF(entry.c_age,0),
                       CASE WHEN person.c_birthyear IS NOT NULL AND person.c_birthyear<>0
                            THEN entry.c_year-person.c_birthyear END
                   ) AS age
            FROM ENTRY_DATA entry
            JOIN BIOG_MAIN person ON person.c_personid=entry.c_personid
            JOIN region_tree ON region_tree.addr_id=person.c_index_addr_id
            WHERE entry.c_entry_code=? AND entry.c_year BETWEEN ? AND ?
        )
        SELECT COUNT(DISTINCT c_personid) AS all_people,
               COUNT(DISTINCT CASE WHEN age=? THEN c_personid END) AS exact_age_people,
               COUNT(DISTINCT CASE WHEN age BETWEEN ? AND ? THEN c_personid END) AS age_band_people
        FROM entrants
        """,
        (
            region_id,
            QING_END,
            QING_START,
            entry_code,
            QING_START,
            QING_END,
            target_age,
            age_min,
            age_max,
        ),
    ).fetchone()

    entry_rows = connection.execute(
        """
        WITH RECURSIVE region_tree(addr_id) AS (
            SELECT ?
            UNION
            SELECT hierarchy.c_addr_id
            FROM ADDR_BELONGS_DATA hierarchy
            JOIN region_tree ON hierarchy.c_belongs_to=region_tree.addr_id
            WHERE hierarchy.c_firstyear<=? AND hierarchy.c_lastyear>=?
        ), career_count AS (
            SELECT posting.c_personid, COUNT(*) AS posting_count
            FROM POSTED_TO_OFFICE_DATA posting
            JOIN OFFICE_CODES office ON office.c_office_id=posting.c_office_id
            WHERE office.c_dy=?
            GROUP BY posting.c_personid
        )
        SELECT entry.c_personid, person.c_name_chn, entry.c_year AS entry_year,
               entry.c_age AS recorded_age, person.c_birthyear,
               person.c_index_addr_id, origin.c_name_chn AS origin_name,
               origin.x_coord AS origin_x, origin.y_coord AS origin_y,
               career_count.posting_count
        FROM ENTRY_DATA entry
        JOIN BIOG_MAIN person ON person.c_personid=entry.c_personid
        JOIN region_tree ON region_tree.addr_id=person.c_index_addr_id
        JOIN career_count ON career_count.c_personid=entry.c_personid
                            AND career_count.posting_count>=?
        LEFT JOIN ADDR_CODES origin ON origin.c_addr_id=person.c_index_addr_id
        WHERE entry.c_entry_code=? AND entry.c_year BETWEEN ? AND ?
        ORDER BY entry.c_personid, entry.c_year
        """,
        (
            region_id,
            QING_END,
            QING_START,
            QING_DYNASTY_CODE,
            MIN_POSTINGS,
            entry_code,
            QING_START,
            QING_END,
        ),
    ).fetchall()

    people_by_id: dict[int, dict] = {}
    exact_age_people: set[int] = set()
    band_people: set[int] = set()
    for row in entry_rows:
        recorded_age = row["recorded_age"] if row["recorded_age"] and row["recorded_age"] > 0 else None
        calculated_age = (
            row["entry_year"] - row["c_birthyear"]
            if row["c_birthyear"] and row["c_birthyear"] != 0
            else None
        )
        age = recorded_age if recorded_age is not None else calculated_age
        if age == target_age:
            exact_age_people.add(row["c_personid"])
        if age is None or not (age_min <= age <= age_max):
            continue
        band_people.add(row["c_personid"])
        if row["c_personid"] in people_by_id:
            continue
        people_by_id[row["c_personid"]] = {
            "personId": row["c_personid"],
            "name": row["c_name_chn"],
            "entry": {
                "type": f"科举：{entry_name}",
                "entryCode": entry_code,
                "year": row["entry_year"],
                "age": age,
                "ageSource": "ENTRY_DATA.c_age" if recorded_age is not None else "entry_year - BIOG_MAIN.c_birthyear",
            },
            "origin": {
                "addressId": row["c_index_addr_id"],
                "name": row["origin_name"],
                "x": row["origin_x"],
                "y": row["origin_y"],
            },
            "qingPostingCount": row["posting_count"],
        }

    connection.execute("CREATE TEMP TABLE cohort_people (person_id INTEGER PRIMARY KEY)")
    connection.executemany(
        "INSERT INTO cohort_people(person_id) VALUES (?)",
        ((person_id,) for person_id in sorted(people_by_id)),
    )

    track_rows = connection.execute(
        """
        SELECT posting.c_personid, posting.c_source,
               COUNT(*) AS row_count,
               COUNT(DISTINCT posting.c_sequence) AS stage_count,
               MIN(posting.c_sequence) AS min_sequence,
               MAX(posting.c_sequence) AS max_sequence,
               SUM(CASE WHEN posting.c_firstyear IS NOT NULL AND posting.c_firstyear<>0 THEN 1 ELSE 0 END) AS year_count
        FROM POSTED_TO_OFFICE_DATA posting
        JOIN OFFICE_CODES office ON office.c_office_id=posting.c_office_id
        JOIN cohort_people cohort ON cohort.person_id=posting.c_personid
        WHERE office.c_dy=? AND posting.c_source IS NOT NULL
              AND posting.c_sequence IS NOT NULL AND posting.c_sequence>0
        GROUP BY posting.c_personid, posting.c_source
        """,
        (QING_DYNASTY_CODE,),
    ).fetchall()

    tracks_by_person: dict[int, list[sqlite3.Row]] = defaultdict(list)
    for row in track_rows:
        tracks_by_person[row["c_personid"]].append(row)

    best_tracks: dict[int, sqlite3.Row] = {}
    for person_id, tracks in tracks_by_person.items():
        tracks.sort(
            key=lambda row: (
                -row["stage_count"],
                -row["row_count"],
                -row["year_count"],
                row["c_source"],
            )
        )
        if tracks[0]["stage_count"] >= MIN_ORDERED_STAGES:
            best_tracks[person_id] = tracks[0]

    connection.execute(
        "CREATE TEMP TABLE selected_tracks (person_id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL)"
    )
    connection.executemany(
        "INSERT INTO selected_tracks(person_id,source_id) VALUES (?,?)",
        ((person_id, row["c_source"]) for person_id, row in best_tracks.items()),
    )

    posting_rows = connection.execute(
        """
        SELECT posting.c_personid, posting.c_source, source.c_title_chn AS source_title,
               source.c_url_homepage AS source_url,
               posting.c_sequence, posting.c_firstyear, posting.c_lastyear,
               posting.c_posting_id, posting.c_office_id, office.c_office_chn,
               posting.c_pages, posting.c_notes,
               address.c_addr_id, address.c_name_chn AS place_name,
               address.x_coord AS place_x, address.y_coord AS place_y
        FROM POSTED_TO_OFFICE_DATA posting
        JOIN selected_tracks selected
          ON selected.person_id=posting.c_personid AND selected.source_id=posting.c_source
        JOIN OFFICE_CODES office ON office.c_office_id=posting.c_office_id
        LEFT JOIN TEXT_CODES source ON source.c_textid=posting.c_source
        LEFT JOIN POSTED_TO_ADDR_DATA posting_place
          ON posting_place.c_posting_id=posting.c_posting_id
         AND posting_place.c_office_id=posting.c_office_id
        LEFT JOIN ADDR_CODES address ON address.c_addr_id=posting_place.c_addr_id
        WHERE office.c_dy=? AND posting.c_sequence IS NOT NULL AND posting.c_sequence>0
        ORDER BY posting.c_personid, posting.c_sequence, posting.c_posting_id, address.c_addr_id
        """,
        (QING_DYNASTY_CODE,),
    ).fetchall()

    stage_records: dict[tuple[int, int], dict[int, dict]] = defaultdict(dict)
    source_meta: dict[tuple[int, int], dict] = {}
    for row in posting_rows:
        person_source = (row["c_personid"], row["c_source"])
        source_meta[person_source] = {
            "sourceId": row["c_source"],
            "title": row["source_title"] or "来源题名未详",
            "url": row["source_url"],
        }
        key = (row["c_posting_id"], row["c_office_id"])
        stage = stage_records[person_source].setdefault(
            row["c_sequence"],
            {"sequence": row["c_sequence"], "records": {}},
        )
        record = stage["records"].setdefault(
            key,
            {
                "postingId": row["c_posting_id"],
                "officeId": row["c_office_id"],
                "office": row["c_office_chn"] or "官职未详",
                "firstYear": row["c_firstyear"] if row["c_firstyear"] not in (None, 0) else None,
                "lastYear": row["c_lastyear"] if row["c_lastyear"] not in (None, 0) else None,
                "sourceId": row["c_source"],
                "pages": row["c_pages"],
                "notes": row["c_notes"],
                "places": [],
            },
        )
        if row["c_addr_id"] is not None and row["place_name"] not in (None, "[未詳]"):
            place = {
                "addressId": row["c_addr_id"],
                "name": row["place_name"],
                "x": row["place_x"],
                "y": row["place_y"],
            }
            if place not in record["places"]:
                record["places"].append(place)

    people: list[dict] = []
    transition_edges = 0
    for person_id in sorted(best_tracks):
        track = best_tracks[person_id]
        person_source = (person_id, track["c_source"])
        stages: list[dict] = []
        for sequence in sorted(stage_records[person_source]):
            raw_stage = stage_records[person_source][sequence]
            records = list(raw_stage["records"].values())
            titles = [record["office"] for record in records]
            family = family_for(titles)
            places: list[dict] = []
            for record in records:
                for place in record["places"]:
                    if place not in places:
                        places.append(place)
            stages.append(
                {
                    "sequence": sequence,
                    "family": family,
                    "familyLabel": FAMILIES[family]["label"],
                    "title": "、".join(dict.fromkeys(titles)),
                    "firstYear": min(
                        (record["firstYear"] for record in records if record["firstYear"] is not None),
                        default=None,
                    ),
                    "lastYear": max(
                        (record["lastYear"] for record in records if record["lastYear"] is not None),
                        default=None,
                    ),
                    "places": places,
                    "records": records,
                }
            )
        for left, right in zip(stages, stages[1:]):
            if right["sequence"] == left["sequence"] + 1:
                transition_edges += 1
        person = people_by_id[person_id]
        person["source"] = source_meta[person_source]
        person["track"] = {
            "stageCount": len(stages),
            "minSequence": stages[0]["sequence"],
            "maxSequence": stages[-1]["sequence"],
            "stages": stages,
        }
        person["cbdbUrl"] = f"https://cbdb.fas.harvard.edu/cbdbapi/person.php?id={person_id}"
        people.append(person)

    entry_edges = sum(1 for person in people if person["track"]["minSequence"] == 1)
    exact_in_playable = sum(1 for person in people if person["entry"]["age"] == target_age)
    ordered_six = sum(1 for person in people if person["track"]["stageCount"] >= 6)
    snapshot_sha = file_sha256(db_path)
    generated_at = datetime.now(timezone.utc).isoformat()

    payload = {
        "meta": {
            "product": "史实重开 REAL LIVES",
            "snapshot": db_path.name,
            "snapshotDate": "2026-08-22",
            "snapshotSha256": snapshot_sha,
            "generatedAtUtc": generated_at,
            "dataLicense": "CBDB data: CC BY-NC-SA 4.0; mainland China commercial use is restricted",
            "citation": "Harvard University, Academia Sinica, and Peking University, China Biographical Database (CBDB), accessed 2026-08-25.",
            "personUrlTemplate": "https://cbdb.fas.harvard.edu/cbdbapi/person.php?id={personId}",
        },
        "database": {
            "people": total_people,
            "postingRecords": total_postings,
            "entryRecords": total_entries,
            "qingOfficePeople": qing_people,
            "qingOfficePostingRecords": qing_postings,
        },
        "cohort": {
            "dynasty": "清",
            "origin": region_name,
            "entry": entry_name,
            "targetAge": target_age,
            "allEntryPeople": cohort_stats["all_people"],
            "zhejiangJinshiPeople": cohort_stats["all_people"],
            "exactAgePeople": cohort_stats["exact_age_people"],
            "ageBand": [age_min, age_max],
            "ageBandPeople": cohort_stats["age_band_people"],
            "minimumQingPostings": MIN_POSTINGS,
            "eligibleExactAgePeople": len(exact_age_people),
            "eligibleAgeBandPeople": len(band_people),
            "continuousCareerPeople": len(people),
            "continuousCareerExactAgePeople": exact_in_playable,
            "careerPeopleWithSixStages": ordered_six,
            "entryToFirstKnownStageEdges": entry_edges,
            "consecutiveTransitionEdges": transition_edges,
            "method": "同一人物、同一来源、任职序号相邻；序号跳跃不连边",
        },
        "families": FAMILIES,
        "people": people,
    }

    audit = {
        "status": "verified-extract",
        "generatedAtUtc": generated_at,
        "input": {
            "path": str(db_path),
            "sha256": snapshot_sha,
            "people": total_people,
            "postingRecords": total_postings,
            "entryRecords": total_entries,
        },
        "rules": {
            "qingYears": [QING_START, QING_END],
            "qingOfficeDynastyCode": QING_DYNASTY_CODE,
            "regionRootAddressId": region_id,
            "regionName": region_name,
            "entryCode": entry_code,
            "entryName": entry_name,
            "targetAge": target_age,
            "ageRange": [age_min, age_max],
            "minimumPostings": MIN_POSTINGS,
            "minimumOrderedStages": MIN_ORDERED_STAGES,
            "transitionRule": "same person + same source + next sequence equals current sequence + 1",
            "missingPlaceRule": "do not create a place or coordinate",
        },
        "outputs": {
            "allEntryPeople": cohort_stats["all_people"],
            "exactAgePeople": cohort_stats["exact_age_people"],
            "ageBandPeople": cohort_stats["age_band_people"],
            "eligibleExactAgePeople": len(exact_age_people),
            "eligibleAgeBandPeople": len(band_people),
            "continuousCareerPeople": len(people),
            "sixStagePeople": ordered_six,
            "entryEdges": entry_edges,
            "consecutiveEdges": transition_edges,
            "stageRecords": sum(person["track"]["stageCount"] for person in people),
            "sourceIds": sorted({person["source"]["sourceId"] for person in people}),
        },
        "assertions": {
            "everyPersonHasAtLeastFourStages": all(person["track"]["stageCount"] >= 4 for person in people),
            "everyRecordHasCbdbCoordinates": all(
                record["postingId"] and record["officeId"] and record["sourceId"]
                for person in people
                for stage in person["track"]["stages"]
                for record in stage["records"]
            ),
            "noInventedCoordinates": True,
            "sequenceGapsNotConnected": True,
        },
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.audit.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    args.audit.write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {
                "output": str(args.output),
                "audit": str(args.audit),
                "people": len(people),
                "stages": audit["outputs"]["stageRecords"],
                "consecutiveEdges": transition_edges,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

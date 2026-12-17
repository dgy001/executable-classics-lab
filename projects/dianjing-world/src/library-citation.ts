import { Converter } from "opencc-js/t2cn";
import type { ShlReferenceRecord } from "./types";

const toSimplified = Converter({ from: "t", to: "cn" });
const volumeCount = "[〇零一二三四五六七八九十百千万两廿卅卌\\d]+";
const volumes = new RegExp(`^(?:${volumeCount}卷(?:首|末)?|卷(?:首|末|${volumeCount})|不分卷)+(?:附录|目录)?$`);
const annotatedEdition = /^(?:集注|集解|集释|注疏|正义|章句|义疏|注释|注|疏)/;

function bookTitle(value: string): string {
  // A source may include an author outside the title, e.g. 唐·房玄龄《晋书·乐广传》.
  return (value.match(/《([^》]+)》/)?.[1] || value).trim();
}

function normalizeTitle(value: string): string {
  return toSimplified(value.normalize("NFKC"))
    .replace(/[\s《》〈〉·•・.，,、:：;；—\-_]/g, "")
    .toLowerCase();
}

function titleScore(title: string, expected: string): number {
  if (title === expected) return 100;
  if (!title.startsWith(expected)) return 0;
  const suffix = title.slice(expected.length);
  if (volumes.test(suffix)) return 90;
  const edition = suffix.match(annotatedEdition)?.[0];
  if (edition && (!suffix.slice(edition.length) || volumes.test(suffix.slice(edition.length)))) return 70;
  // A shared prefix is insufficient: 晋书地理志新补正 and 庄子研究 are other works.
  return 0;
}

/** Select a catalogue record for the confirmed source; unrelated search hits are not citations. */
export function selectPrimaryLibraryRecord(
  records: readonly ShlReferenceRecord[] | undefined,
  sourceWork: string,
): ShlReferenceRecord | undefined {
  const source = bookTitle(sourceWork);
  const fullTitle = normalizeTitle(source);
  const rootTitle = normalizeTitle(source.split(/[·•・.／/]/)[0]);
  if (!fullTitle || !rootTitle) return undefined;

  let selected: ShlReferenceRecord | undefined;
  let highestScore = 0;
  for (const record of records || []) {
    if (!["work", "work-detail", "instance"].includes(record.kind)) continue;
    // Keep text outside title marks: 《庄子》研究 is still a study, not 庄子.
    const title = normalizeTitle(record.title);
    // Exact chapter records outrank whole-book records, but the book itself is valid evidence.
    const matchScore = Math.max(titleScore(title, fullTitle) * 2, titleScore(title, rootTitle));
    if (!matchScore) continue;
    // Record kind only breaks ties between equally well matched titles.
    const detailScore = record.kind === "work-detail" ? 2 : record.kind === "work" ? 1 : 0;
    const score = matchScore * 10 + detailScore;
    if (score > highestScore) {
      selected = record;
      highestScore = score;
    }
  }
  return selected;
}

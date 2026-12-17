const canonicalSentencePattern = /[^。！？；\n]+[。！？；]+(?:[’”」』])?|\n+|[^。！？；\n]+$/g;

function comparableSentence(value: string): string {
  return value.replace(/\s+/g, "").trim();
}

/**
 * Removes only provable, contiguous repeated passages while preserving the
 * first occurrence, original order, punctuation, and every unique sentence.
 * Short rhetorical repetitions are intentionally retained.
 */
export function normalizeCanonicalText(value: string): string {
  const text = value.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").trim();
  if (!text) return "";
  const sentences = text.match(canonicalSentencePattern) || [text];
  const comparable = sentences.map(comparableSentence);
  const removed = new Uint8Array(sentences.length);

  for (let index = 0; index < sentences.length;) {
    let longestRun = 0;
    for (let previous = 0; previous < index; previous += 1) {
      if (!comparable[index] || comparable[previous] !== comparable[index]) continue;
      let run = 0;
      let characterCount = 0;
      while (
        index + run < sentences.length
        && previous + run < index
        && comparable[previous + run] === comparable[index + run]
      ) {
        characterCount += comparable[index + run].length;
        run += 1;
      }
      if (run >= 3 && characterCount >= 80) longestRun = Math.max(longestRun, run);
    }
    if (longestRun) {
      for (let duplicate = index; duplicate < index + longestRun; duplicate += 1) removed[duplicate] = 1;
      // A faulty overlap can prepend a few already-seen sentences in a
      // different order before the long exact run. They are removable only
      // when each sentence already appeared before this duplicate passage.
      let prefix = index - 1;
      let prefixBudget = 8;
      while (prefix >= 0 && prefixBudget > 0 && comparable[prefix].length >= 6) {
        const appearedBefore = comparable.slice(0, prefix).includes(comparable[prefix]);
        if (!appearedBefore) break;
        removed[prefix] = 1;
        prefix -= 1;
        prefixBudget -= 1;
      }
      index += longestRun;
      continue;
    }
    index += 1;
  }

  return sentences.filter((_, index) => !removed[index]).join("").replace(/\n{3,}/g, "\n\n").trim();
}

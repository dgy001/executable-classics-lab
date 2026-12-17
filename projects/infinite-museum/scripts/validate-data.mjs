import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/data.ts", import.meta.url), "utf8");
const ids = [...source.matchAll(/^\s+id: "([^"]+)",$/gm)].map((match) => match[1]);
const recordIds = ids.filter((id) => !id.startsWith("src-"));
const duplicateIds = recordIds.filter((id, index) => recordIds.indexOf(id) !== index);
const urlCount = (source.match(/https:\/\//g) ?? []).length;
const sourceCount = (source.match(/id: "src-/g) ?? []).length;

if (duplicateIds.length) {
  throw new Error(`Duplicate record ids: ${[...new Set(duplicateIds)].join(", ")}`);
}
if (recordIds.length < 12) throw new Error(`Expected at least 12 records, found ${recordIds.length}`);
if (urlCount !== sourceCount) throw new Error(`Every source must have one URL: ${urlCount} URLs / ${sourceCount} sources`);

console.log(`Validated ${recordIds.length} evidence records and ${sourceCount} source links.`);

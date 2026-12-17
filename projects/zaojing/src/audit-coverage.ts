import type { AuditFinding } from "./types.ts";

export interface AuditMarkerCoverage {
  totalLines: number;
  linesWithMarkers: number;
  unmarkedLineNumbers: number[];
  findingCount: number;
  markedPercent: number;
}

export function computeAuditMarkerCoverage(lines: string[], audit: AuditFinding[]): AuditMarkerCoverage {
  const totalLines = lines.length;
  const markedLines = new Set(
    audit
      .map((finding) => finding.line)
      .filter((line) => Number.isInteger(line) && line >= 1 && line <= totalLines),
  );
  const unmarkedLineNumbers = Array.from({ length: totalLines }, (_, index) => index + 1)
    .filter((line) => !markedLines.has(line));

  return {
    totalLines,
    linesWithMarkers: markedLines.size,
    unmarkedLineNumbers,
    findingCount: audit.length,
    markedPercent: totalLines ? Math.round((markedLines.size / totalLines) * 100) : 0,
  };
}

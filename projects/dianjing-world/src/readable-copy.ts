export function readableMomentPrompt(value: string): string {
  const text = (value || "").trim();
  if (/[。！？!?][”’」』）)]?$/.test(text)) return text;
  // Older generated copies can end halfway through a question. Keep the
  // complete observation before it, without inventing the missing answer.
  const firstClause = text.split(/[，,；;：:\n]/)[0]?.trim();
  if (firstClause && firstClause !== text && firstClause.length >= 6 && !/[的并却或与和及把被让因从在向就而]$/.test(firstClause)) {
    return `${firstClause}。你注意到了什么？`;
  }
  return "眼前这一幕，你注意到了什么？";
}

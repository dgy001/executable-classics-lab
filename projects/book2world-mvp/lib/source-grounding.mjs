export function assertGroundedCompilation(inputText, resolution, schema, confirmedResolution) {
  const compactInput = inputText.replace(/\s+/g, "");
  const compactSource = resolution.canonicalText.replace(/\s+/g, "");
  // inputKind records the user's original clue, even after the upstream step
  // has resolved and confirmed the full text. Do not reclassify that text by
  // looking for prose particles: valid poems need not contain any of them.
  const confirmedSource = ["high", "medium"].includes(confirmedResolution?.confidence)
    && String(confirmedResolution?.canonicalText || "").replace(/\s+/g, "") === compactSource;
  const titleOnly = compactInput.length < 40 && /(?:书|传|记|表|疏|赋|论|篇)$/.test(compactInput);
  const inputLooksOriginal = /[。；！？]/.test(inputText) && /[之其者也矣焉乃遂故曰]/.test(inputText);
  if (resolution.confidence === "low" || compactSource.length < 30
    || (!confirmedSource && resolution.inputKind === "clue" && compactSource === compactInput && !inputLooksOriginal)
    || (titleOnly && compactSource === compactInput)) {
    throw new Error("没有找到可靠的典籍正文，已停止生成，避免拿篇名或线索编造故事");
  }
  for (const step of schema.steps) {
    const quote = String(step.quote || "").replace(/\s+/g, "");
    if (quote.length < 2 || !compactSource.includes(quote)) {
      throw new Error(`“${step.short}”没有原文依据，已停止生成`);
    }
  }
}

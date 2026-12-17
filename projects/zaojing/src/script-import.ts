export type ScriptImportFormat = "final-draft-fdx";

export interface ImportedScript {
  format: ScriptImportFormat;
  text: string;
  paragraphCount: number;
  sceneHeadingCount: number;
}

export class ScriptImportError extends Error {
  readonly code: "UNSAFE_XML" | "NOT_FDX" | "MALFORMED_FDX" | "EMPTY_SCRIPT";

  constructor(code: ScriptImportError["code"], message: string) {
    super(message);
    this.name = "ScriptImportError";
    this.code = code;
  }
}

function decodeCodePoint(value: number, fallback: string): string {
  if (!Number.isInteger(value) || value <= 0 || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) return fallback;
  return String.fromCodePoint(value);
}

function decodeXmlText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (entity, hex: string) => decodeCodePoint(Number.parseInt(hex, 16), entity))
    .replace(/&#([0-9]+);/g, (entity, decimal: string) => decodeCodePoint(Number.parseInt(decimal, 10), entity))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[name] ?? _);
}

function attributeValue(attributes: string, name: string): string | undefined {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = attributes.match(new RegExp(`\\b${escapedName}\\s*=\\s*(["'])(.*?)\\1`, "i"));
  return match ? decodeXmlText(match[2] ?? "") : undefined;
}

function paragraphText(body: string): string {
  const withoutNonScriptBlocks = body.replace(/<(?:ScriptNote|SceneProperties|Beat|Bookmark)\b[^>]*>[\s\S]*?<\/(?:ScriptNote|SceneProperties|Beat|Bookmark)\s*>/gi, "");
  const textNodes: string[] = [];
  const textPattern = /<Text\b[^>]*>([\s\S]*?)<\/Text\s*>/gi;
  let match: RegExpExecArray | null;
  while ((match = textPattern.exec(withoutNonScriptBlocks))) {
    const value = decodeXmlText(match[1] ?? "").replaceAll("\r\n", "\n").replaceAll("\r", "\n");
    textNodes.push(value);
  }
  return textNodes.join("").replace(/[\t\f\v]+/g, " ").trim();
}

function findRootContent(xml: string): string | undefined {
  const stack: string[] = [];
  let contentStart: number | undefined;
  let cursor = 0;

  while (cursor < xml.length) {
    const open = xml.indexOf("<", cursor);
    if (open < 0) break;
    if (xml.startsWith("<!--", open)) {
      const end = xml.indexOf("-->", open + 4);
      if (end < 0) return undefined;
      cursor = end + 3;
      continue;
    }
    if (xml.startsWith("<![CDATA[", open)) {
      const end = xml.indexOf("]]>", open + 9);
      if (end < 0) return undefined;
      cursor = end + 3;
      continue;
    }
    if (xml.startsWith("<?", open)) {
      const end = xml.indexOf("?>", open + 2);
      if (end < 0) return undefined;
      cursor = end + 2;
      continue;
    }

    let quote: string | undefined;
    let close = open + 1;
    for (; close < xml.length; close += 1) {
      const character = xml[close];
      if (quote) {
        if (character === quote) quote = undefined;
      } else if (character === '"' || character === "'") {
        quote = character;
      } else if (character === ">") {
        break;
      }
    }
    if (close >= xml.length) return undefined;

    const token = xml.slice(open + 1, close).trim();
    cursor = close + 1;
    if (!token || token.startsWith("!")) continue;
    const isClosing = token.startsWith("/");
    const isSelfClosing = token.endsWith("/");
    const name = token.replace(/^\//, "").match(/^([^\s/>]+)/)?.[1]?.split(":").at(-1);
    if (!name) continue;

    if (isClosing) {
      if (name === "Content" && contentStart !== undefined && stack.length === 2 && stack[0] === "FinalDraft" && stack[1] === "Content") {
        return xml.slice(contentStart, open);
      }
      if (stack.at(-1) === name) stack.pop();
      continue;
    }

    const isRootContent = name === "Content" && stack.length === 1 && stack[0] === "FinalDraft";
    if (!isSelfClosing) stack.push(name);
    if (isRootContent) contentStart = cursor;
  }

  return undefined;
}

export function parseFinalDraftXml(rawXml: string): ImportedScript {
  const xml = rawXml.replace(/^\uFEFF/, "").trim();
  if (/<!DOCTYPE\b|<!ENTITY\b/i.test(xml)) {
    throw new ScriptImportError("UNSAFE_XML", "FDX 含外部实体或文档类型声明，已停止解析");
  }
  if (!/<FinalDraft(?:\s|>)/i.test(xml)) {
    throw new ScriptImportError("NOT_FDX", "文件不是 Final Draft XML 文档");
  }

  const content = findRootContent(xml);
  if (content === undefined) {
    throw new ScriptImportError("MALFORMED_FDX", "FDX 缺少完整的 Content 剧本区");
  }

  const paragraphs: string[] = [];
  let sceneHeadingCount = 0;
  const paragraphPattern = /<Paragraph\b([^>]*)>([\s\S]*?)<\/Paragraph\s*>/gi;
  let match: RegExpExecArray | null;
  while ((match = paragraphPattern.exec(content))) {
    const text = paragraphText(match[2] ?? "");
    if (!text) continue;
    paragraphs.push(text);
    if (attributeValue(match[1] ?? "", "Type")?.toLowerCase() === "scene heading") sceneHeadingCount += 1;
  }

  if (!paragraphs.length) {
    throw new ScriptImportError("EMPTY_SCRIPT", "FDX 没有可读取的剧本段落");
  }

  return {
    format: "final-draft-fdx",
    text: paragraphs.join("\n"),
    paragraphCount: paragraphs.length,
    sceneHeadingCount,
  };
}

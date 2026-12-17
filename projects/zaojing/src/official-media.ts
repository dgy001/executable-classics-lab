const OFFICIAL_IMAGE_ORIGIN = "https://img.library.sh.cn";
const SENSITIVE_QUERY_KEYS = new Set([
  "access_token",
  "api_key",
  "apikey",
  "authorization",
  "key",
  "secret",
  "token",
]);

function isOfficialLibraryHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  return normalized === "library.sh.cn" || normalized.endsWith(".library.sh.cn");
}

export function normalizeOfficialImageUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 4_000 || /[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;

  let candidate = trimmed;
  if (candidate.startsWith("//")) candidate = `https:${candidate}`;
  else if (!/^[a-z][a-z\d+.-]*:/i.test(candidate)) {
    candidate = candidate.startsWith("/") ? candidate : `/${candidate}`;
  }

  try {
    const url = new URL(candidate, OFFICIAL_IMAGE_ORIGIN);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !isOfficialLibraryHost(url.hostname)) return undefined;
    if (url.username || url.password) return undefined;
    url.protocol = "https:";
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) url.searchParams.delete(key);
    }
    return url.href;
  } catch {
    return undefined;
  }
}

export function isCanonicalOfficialImageUrl(value: string): boolean {
  return value.startsWith("https://") && normalizeOfficialImageUrl(value) === value;
}

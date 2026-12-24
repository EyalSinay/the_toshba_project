const MAX_CACHED_TEXTS = 5_000;
const TIMEOUT_MS = 10_000;

const texts = new Map<string, string>();

/** Text from Sefaria arrives as a string or as nested arrays of HTML strings. */
export function toPlainText(hebrew: unknown): string {
  const parts = Array.isArray(hebrew) ? hebrew.flat(Infinity) : [hebrew ?? ''];
  return parts
    .join(' ')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/** Fetches the Hebrew text of one source, or null when Sefaria can't provide it. */
export async function fetchSourceText(path: string): Promise<string | null> {
  const cached = texts.get(path);
  if (cached !== undefined) return cached;

  try {
    const response = await fetch(
      `https://www.sefaria.org/api/texts/${encodeURIComponent(path)}?lang=he&context=0`,
      { signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { he?: unknown } | null;
    const text = toPlainText(body?.he);

    // Map keeps insertion order, so the first key is the oldest entry.
    if (texts.size >= MAX_CACHED_TEXTS) texts.delete(texts.keys().next().value!);
    texts.set(path, text);
    return text;
  } catch (error) {
    console.error('[sefaria] fetch failed', error);
    return null;
  }
}

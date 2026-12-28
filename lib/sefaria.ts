const MAX_CACHED_TEXTS = 5_000;
const TIMEOUT_MS = 10_000;

const texts = new Map<string, string>();

const NAMED_CHARACTERS: Record<string, string> = {
  nbsp: ' ',
  thinsp: ' ',
  ensp: ' ',
  emsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** Reads one HTML character reference, such as `&nbsp;` or `&#1488;`. An unknown one stays as it is. */
function decodeCharacter(reference: string, name: string): string {
  if (!name.startsWith('#')) return NAMED_CHARACTERS[name] ?? reference;
  const isHex = name[1] === 'x' || name[1] === 'X';
  const code = Number.parseInt(name.slice(isHex ? 2 : 1), isHex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : reference;
}

/**
 * Text from Sefaria arrives as a string or as nested arrays of HTML strings.
 * Words are separated by exactly one space, since a citation counts them.
 */
export function toPlainText(hebrew: unknown): string {
  const parts = Array.isArray(hebrew) ? hebrew.flat(Infinity) : [hebrew ?? ''];
  return parts
    .join(' ')
    .replace(/<br\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, decodeCharacter)
    .replace(/\s+/g, ' ')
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

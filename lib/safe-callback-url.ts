const DEFAULT_URL = '/articles';
// Only the origin of this base matters: it is never requested.
const BASE = 'http://internal.invalid';

/** Keeps a post-login redirect inside the site; anything else becomes /articles. */
export function safeCallbackUrl(raw: string | null | undefined): string {
  // Relative only: a browser reads "//host" and "/\host" as another site.
  if (!raw || !/^\/(?![/\\])/.test(raw)) return DEFAULT_URL;
  try {
    const url = new URL(raw, BASE);
    if (url.origin !== BASE) return DEFAULT_URL;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_URL;
  }
}

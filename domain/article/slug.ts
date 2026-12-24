import { transliterate } from 'hebrew-transliteration';

const FALLBACK_SLUG = 'article';

/**
 * Generates a URL-safe slug from a Hebrew title.
 * Transliterates, lowercases, strips diacritics, and normalizes to hyphens.
 * A title with nothing to transliterate (e.g. punctuation only) still needs an
 * addressable slug, so it falls back to a fixed one.
 */
export function generateSlug(title: string): string {
  const transliterated = transliterate(title);
  const slug = transliterated
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining diacritical marks
    .replace(/[ʾʿ]/g, '') // strip alef/ayin markers
    .replace(/[^a-z0-9]+/g, '-') // non-alphanum to hyphen
    .replace(/-+/g, '-') // collapse consecutive hyphens
    .replace(/^-|-$/g, ''); // trim leading/trailing hyphens
  return slug || FALLBACK_SLUG;
}

/**
 * Resolves slug conflicts by appending -2, -3, etc.
 */
export function resolveSlugConflict(baseSlug: string, existingSlugs: Set<string>): string {
  if (!existingSlugs.has(baseSlug)) {
    return baseSlug;
  }
  let suffix = 2;
  while (existingSlugs.has(`${baseSlug}-${suffix}`)) {
    suffix++;
  }
  return `${baseSlug}-${suffix}`;
}

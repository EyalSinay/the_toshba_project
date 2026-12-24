/**
 * Smart label generation for source-range citations.
 *
 * Inputs: the labels of the first and last sources in the range, in the
 * format produced by upload_sources.js (Hebrew, e.g. `"בראשית א׳:א׳"`,
 * `"תלמוד בבלי ברכות ב׳:א׳"`, `"שלחן ערוך אורח חיים א׳:א׳"`).
 *
 * The rule: find the longest common prefix between the two labels that
 * ends at a "natural boundary" (space, gershayim ׳ / ״, colon, comma), and
 * output `<commonPrefix><startSuffix>-<endSuffix>`. If the two labels are
 * identical the result is just that label. Word indexes do NOT participate
 * — the label describes the source range only.
 *
 * Examples:
 *   start=`בראשית א׳:א׳`,            end=`בראשית א׳:ג׳`              → `בראשית א׳:א׳-ג׳`
 *   start=`בראשית א׳:כט`,            end=`בראשית ב׳:ה׳`              → `בראשית א׳:כט-ב׳:ה׳`
 *   start=`תלמוד בבלי ברכות ב׳:א׳`,   end=`תלמוד בבלי ברכות ב׳:ב׳`     → `תלמוד בבלי ברכות ב׳:א׳-ב׳`
 *   start=end                                                        → start label unchanged
 */

const BOUNDARY_CHARS = new Set<string>([' ', '׳', '״', ':', ',']);

export function buildSourceRangeLabel(startLabel: string, endLabel: string): string {
  if (startLabel === endLabel) return startLabel;

  // Walk both strings character-by-character, tracking the last boundary
  // before the divergence point.
  const limit = Math.min(startLabel.length, endLabel.length);
  let firstDiff = limit;
  for (let i = 0; i < limit; i++) {
    if (startLabel[i] !== endLabel[i]) {
      firstDiff = i;
      break;
    }
  }

  // From the divergence point, walk backwards to find the last boundary
  // character. The boundary itself stays in the common prefix.
  let cut = 0;
  for (let i = firstDiff - 1; i >= 0; i--) {
    if (BOUNDARY_CHARS.has(startLabel[i])) {
      cut = i + 1;
      break;
    }
  }

  const commonPrefix = startLabel.slice(0, cut);
  const startSuffix = startLabel.slice(cut);
  const endSuffix = endLabel.slice(cut);

  return `${commonPrefix}${startSuffix}-${endSuffix}`;
}

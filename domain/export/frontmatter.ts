type FieldValue = string | number | boolean | Date | string[] | null | undefined;

/**
 * YAML fields at the top of a file. A JSON string is also a YAML string, so
 * quoting them all leaves no text that could be read as something else. A field
 * without a value is left out.
 */
export function frontmatter(fields: Record<string, FieldValue>): string {
  const lines = Object.entries(fields).flatMap(([name, value]) => {
    if (value === null || value === undefined) return [];
    if (Array.isArray(value)) {
      return [`${name}: [${value.map((item) => JSON.stringify(item)).join(', ')}]`];
    }
    return [`${name}: ${JSON.stringify(value)}`];
  });
  return ['---', ...lines, '---', ''].join('\n');
}

/**
 * The text from `heading` to the next heading of the same or a higher level.
 * With `includeHeading` the returned text starts at the heading line (so
 * `text.replace(result, "")` removes the whole section); without it, the text
 * starts right after the heading line's text.
 */
export function markdownSection(text: string, heading: string, includeHeading: boolean): string {
  const level = /^#+/.exec(heading)?.[0].length ?? 2;
  const start = text.indexOf(`\n${heading}\n`);
  if (start < 0) throw new Error(`no section ${heading}`);
  const from = includeHeading ? start + 1 : start + 1 + heading.length;
  const rest = text.slice(from);
  const next = rest.slice(includeHeading ? heading.length : 0).search(new RegExp(`\\n#{1,${level}} `));
  if (next < 0) return rest;
  return rest.slice(0, (includeHeading ? heading.length : 0) + next + (includeHeading ? 1 : 0));
}

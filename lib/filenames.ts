/**
 * Filename helpers for downloads. Pure functions, unit-tested in
 * tests/filenames.test.ts.
 */

/** Longest slug we will put in a download filename. */
export const MAX_SLUG_LENGTH = 60;

/**
 * Turn an arbitrary title into a filesystem-safe slug:
 * lowercase ASCII letters/digits separated by single hyphens,
 * no leading/trailing hyphen, capped at MAX_SLUG_LENGTH characters.
 * Returns "untitled" when nothing usable remains.
 */
export function sanitizeFileName(title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // strip accents left by NFKD decomposition
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');
  return slug.length > 0 ? slug : 'untitled';
}

/** Download filename for a single generated frame. */
export function frameDownloadName(title: string): string {
  return `pre-wedding-${sanitizeFileName(title)}.png`;
}

/** Download filename for a contact sheet of a whole set. */
export function contactSheetDownloadName(sceneDescription: string): string {
  return `pre-wedding-contact-sheet-${sanitizeFileName(sceneDescription)}.png`;
}

/** Download filename for a concept brief of a whole set. */
export function conceptBriefDownloadName(sceneDescription: string): string {
  return `pre-wedding-concept-brief-${sanitizeFileName(sceneDescription)}.md`;
}

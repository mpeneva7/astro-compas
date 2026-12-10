/** ASCII-safe file name for a saved picture, e.g. "tsveten-svyat-mermaid-long-hair.png". */
export function artworkFilename(illustrationId: string): string {
  const slug = illustrationId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `tsveten-svyat-${slug || 'picture'}.png`;
}

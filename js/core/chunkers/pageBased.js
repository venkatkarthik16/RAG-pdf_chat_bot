export function chunkPageBased(pages) {
  return pages
    .filter(p => p.text && p.text.trim().length > 0)
    .map((p, idx) => ({
      text: p.text.trim(),
      pageNumber: p.pageNumber,
      chunkIndex: idx,
      strategy: 'pageBased'
    }));
}

export function chunkFixedSize(pages, { chunkSize = 512, chunkOverlap = 64 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + chunkSize, text.length);
      const chunkText = text.slice(start, end).trim();

      if (chunkText.length > 0) {
        chunks.push({
          text: chunkText,
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          strategy: 'fixedSize'
        });
      }

      if (end >= text.length) break;
      start += (chunkSize - chunkOverlap);
    }
  }

  return chunks;
}

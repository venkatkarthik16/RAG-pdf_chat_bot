export function chunkParagraph(pages, { chunkSize = 768 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);

    let current = [];
    let currentLength = 0;

    for (const p of paragraphs) {
      if (currentLength + p.length > chunkSize && current.length > 0) {
        chunks.push({
          text: current.join('\n\n'),
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          strategy: 'paragraph'
        });
        current = [];
        currentLength = 0;
      }

      current.push(p);
      currentLength += p.length;
    }

    if (current.length > 0) {
      chunks.push({
        text: current.join('\n\n'),
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
        strategy: 'paragraph'
      });
    }
  }

  return chunks;
}

export function chunkSemantic(pages, { chunkSize = 800 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  // Header patterns (e.g., "1. Introduction", "Section A", "CHAPTER 2", "## Heading")
  const headerRegex = /^(?:(?:[0-9]+(?:\.[0-9]+)*\s+[A-Z])|(?:Chapter\s+[0-9IVXLCDM]+)|(?:Section\s+[0-9A-Z]+)|(?:[A-Z\s]{4,}:)|(?:#{1,4}\s+))/m;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    const lines = text.split('\n');
    let currentSection = [];
    let currentLen = 0;

    for (const line of lines) {
      const isHeader = headerRegex.test(line.trim());

      if (isHeader && currentLen > 200) {
        chunks.push({
          text: currentSection.join('\n').trim(),
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          strategy: 'semantic'
        });
        currentSection = [];
        currentLen = 0;
      }

      currentSection.push(line);
      currentLen += line.length;

      if (currentLen >= chunkSize) {
        chunks.push({
          text: currentSection.join('\n').trim(),
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          strategy: 'semantic'
        });
        currentSection = [];
        currentLen = 0;
      }
    }

    if (currentSection.length > 0 && currentSection.join('\n').trim().length > 0) {
      chunks.push({
        text: currentSection.join('\n').trim(),
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
        strategy: 'semantic'
      });
    }
  }

  return chunks;
}

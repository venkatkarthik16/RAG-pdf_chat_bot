export function chunkParentChild(pages, { parentSize = 1024, childSize = 256, childOverlap = 32 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    // First break page into parents
    let pStart = 0;
    while (pStart < text.length) {
      const pEnd = Math.min(pStart + parentSize, text.length);
      const parentText = text.slice(pStart, pEnd).trim();

      // Inside parent, create children
      let cStart = 0;
      while (cStart < parentText.length) {
        const cEnd = Math.min(cStart + childSize, parentText.length);
        const childText = parentText.slice(cStart, cEnd).trim();

        if (childText.length > 20) {
          chunks.push({
            text: childText,
            parentText: parentText,
            pageNumber: page.pageNumber,
            chunkIndex: chunkIndex++,
            strategy: 'parentChild'
          });
        }

        if (cEnd >= parentText.length) break;
        cStart += (childSize - childOverlap);
      }

      if (pEnd >= text.length) break;
      pStart += (parentSize - 128);
    }
  }

  return chunks;
}

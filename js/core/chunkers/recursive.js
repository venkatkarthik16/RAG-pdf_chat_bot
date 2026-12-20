export function chunkRecursive(pages, { chunkSize = 512, chunkOverlap = 64 } = {}) {
  const separators = ['\n\n', '\n', '. ', '? ', '! ', ' ', ''];
  const chunks = [];
  let globalIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    const pageChunks = splitTextRecursively(text, chunkSize, chunkOverlap, separators);
    for (const chunkText of pageChunks) {
      if (chunkText.trim().length > 0) {
        chunks.push({
          text: chunkText.trim(),
          pageNumber: page.pageNumber,
          chunkIndex: globalIndex++,
          strategy: 'recursive'
        });
      }
    }
  }

  return chunks;
}

function splitTextRecursively(text, chunkSize, chunkOverlap, separators) {
  const finalChunks = [];
  if (text.length <= chunkSize) {
    return [text];
  }

  let separator = '';
  let newSeparators = [];
  for (let i = 0; i < separators.length; i++) {
    const s = separators[i];
    if (s === '' || text.includes(s)) {
      separator = s;
      newSeparators = separators.slice(i + 1);
      break;
    }
  }

  const splits = separator ? text.split(separator) : [text];
  let currentDoc = [];
  let totalLen = 0;

  for (const split of splits) {
    const piece = split + (separator ? separator : '');
    if (piece.length > chunkSize) {
      // Split piece even further
      if (currentDoc.length > 0) {
        const merged = currentDoc.join('').trim();
        if (merged) finalChunks.push(merged);
        currentDoc = [];
        totalLen = 0;
      }
      const subPieces = splitTextRecursively(piece, chunkSize, chunkOverlap, newSeparators);
      finalChunks.push(...subPieces);
      continue;
    }

    if (totalLen + piece.length > chunkSize) {
      if (currentDoc.length > 0) {
        const docString = currentDoc.join('').trim();
        if (docString) finalChunks.push(docString);

        // carry over at most chunkOverlap characters from the end of the finished chunk
        while (currentDoc.length > 0 && (totalLen > chunkOverlap || totalLen + piece.length > chunkSize)) {
          totalLen -= currentDoc.shift().length;
        }
      }
    }

    currentDoc.push(piece);
    totalLen += piece.length;
  }

  if (currentDoc.length > 0) {
    const docString = currentDoc.join('').trim();
    if (docString) finalChunks.push(docString);
  }

  return finalChunks;
}

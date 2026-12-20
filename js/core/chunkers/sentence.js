export function chunkSentence(pages, { chunkSize = 512, chunkOverlap = 64 } = {}) {
  const chunks = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text;
    if (!text) continue;

    // Split sentences using Intl.Segmenter or regex
    const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [text];

    let current = [];
    let currentLength = 0;

    for (const rawSentence of sentences) {
      const sentence = rawSentence.trim();
      if (!sentence) continue;

      if (currentLength + sentence.length > chunkSize && current.length > 0) {
        chunks.push({
          text: current.join(' '),
          pageNumber: page.pageNumber,
          chunkIndex: chunkIndex++,
          strategy: 'sentence'
        });

        // Retain last sentence for overlap if appropriate
        if (chunkOverlap > 0 && current.length > 1) {
          const last = current[current.length - 1];
          current = [last];
          currentLength = last.length;
        } else {
          current = [];
          currentLength = 0;
        }
      }

      current.push(sentence);
      currentLength += sentence.length + 1;
    }

    if (current.length > 0) {
      chunks.push({
        text: current.join(' '),
        pageNumber: page.pageNumber,
        chunkIndex: chunkIndex++,
        strategy: 'sentence'
      });
    }
  }

  return chunks;
}

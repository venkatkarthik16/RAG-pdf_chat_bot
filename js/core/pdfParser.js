import * as pdfjsLib from 'pdfjs-dist';
import { performOcrFallback, terminateOcr } from './ocr.js';
import { cleanDocumentText } from './cleaner.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';

const MIN_TEXT_LENGTH = 20;

export async function parsePdf(arrayBuffer, { enableOcr = true, onProgress = null } = {}) {
  const pdf = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    cMapUrl: '/vendor/cmaps/',
    cMapPacked: true
  }).promise;

  let metadata = {};
  try {
    const { info } = await pdf.getMetadata();
    metadata = {
      title: info?.Title || '',
      author: info?.Author || '',
      creationDate: info?.CreationDate || '',
      producer: info?.Producer || ''
    };
  } catch (err) {
    console.warn('Could not read PDF metadata:', err);
  }

  const pages = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      onProgress?.({ page: pageNumber, totalPages: pdf.numPages, status: `Reading page ${pageNumber} of ${pdf.numPages}` });

      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      // hasEOL marks line ends; keeping them lets the chunkers see real line breaks
      let text = content.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim();
      let isOcr = false;

      if (text.length < MIN_TEXT_LENGTH && enableOcr) {
        onProgress?.({ page: pageNumber, totalPages: pdf.numPages, status: `Running OCR on page ${pageNumber}` });
        const ocrText = (await performOcrFallback(page)).trim();
        if (ocrText) {
          text = ocrText;
          isOcr = true;
        }
      }

      pages.push({ pageNumber, text: cleanDocumentText(text), isOcr });
      page.cleanup();
    }
  } finally {
    await terminateOcr();
    await pdf.destroy();
  }

  return { numPages: pdf.numPages, metadata, pages };
}

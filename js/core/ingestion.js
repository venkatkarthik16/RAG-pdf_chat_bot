import { parsePdf } from './pdfParser.js';
import { chunkPages } from './chunkers/index.js';
import { indexedDbVectorStore } from './vectorstore/indexedDbStore.js';
import { refreshBm25Index } from './retrieval/index.js';
import { getDatabase } from '../storage/db.js';
import { settingsStore } from '../storage/settingsStore.js';
import { calculateHash, formatBytes } from '../utils/fileHelpers.js';
import { generateId } from '../utils/id.js';
import { store } from '../ui/store.js';
import { toast } from '../ui/toast.js';
import { makeEmbedder, makeLlmCall } from './services.js';

export async function ingestPdfFiles(files, { onProgress = null } = {}) {
  const pdfFiles = Array.from(files).filter(f => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');

  if (pdfFiles.length === 0) {
    toast.warning('Please select standard PDF files.');
    return;
  }

  if (!settingsStore.hasUsableCredentials()) {
    toast.error('Add a Gemini API key in Settings, or set GEMINI_API_KEY in .env, before indexing.');
    store.setView('settings');
    return;
  }

  const settings = settingsStore.getAll();
  store.setState({ isIngesting: true });

  for (let idx = 0; idx < pdfFiles.length; idx++) {
    const file = pdfFiles[idx];
    const prefix = pdfFiles.length > 1 ? `[${idx + 1}/${pdfFiles.length}] ` : '';

    try {
      if (onProgress) {
        onProgress({ stage: 'Reading', percent: 10, details: `${prefix}Reading ${file.name} (${formatBytes(file.size)})...` });
      }

      const buffer = await file.arrayBuffer();
      const fileHash = await calculateHash(buffer);

      const db = await getDatabase();
      const existingDoc = await db.getFromIndex('documents', 'by_hash', fileHash);
      if (existingDoc) {
        const reindex = confirm(`"${file.name}" is already indexed. Index it again with the current settings?`);
        if (!reindex) continue;
        await indexedDbVectorStore.deleteByDocument(existingDoc.id);
        await db.delete('documents', existingDoc.id);
      }

      if (onProgress) {
        onProgress({ stage: 'Parsing', percent: 30, details: `${prefix}Extracting pages from ${file.name}...` });
      }

      const parseResult = await parsePdf(buffer, {
        enableOcr: settings.enableOcrFallback !== false,
        onProgress: (p) => {
          if (onProgress) {
            const pct = 30 + Math.round((p.page / p.totalPages) * 20);
            onProgress({ stage: 'Parsing', percent: pct, details: `${prefix}${p.status}` });
          }
        }
      });

      if (onProgress) {
        onProgress({ stage: 'Chunking', percent: 55, details: `${prefix}Chunking ${parseResult.numPages} pages...` });
      }

      const rawChunks = chunkPages(settings.chunkStrategy || 'recursive', parseResult.pages, {
        chunkSize: settings.chunkSize || 512,
        chunkOverlap: settings.chunkOverlap || 64
      });

      if (rawChunks.length === 0) {
        throw new Error('No readable text found in this PDF.');
      }

      const docId = generateId('doc');
      const preparedChunks = rawChunks.map((c, i) => ({
        id: `${docId}_chk_${i}`,
        docId,
        docName: file.name,
        text: c.text,
        parentText: c.parentText || null,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        strategy: c.strategy,
        hash: ''
      }));

      for (const chk of preparedChunks) {
        chk.hash = await calculateHash(chk.text);
      }

      if (onProgress) {
        onProgress({ stage: 'Embedding', percent: 70, details: `${prefix}Generating vectors for ${preparedChunks.length} chunks...` });
      }

      const embedder = makeEmbedder();
      const embeddings = await embedder.embedDocuments(preparedChunks, {
        onProgress: (prog) => {
          const pct = 70 + Math.round((prog.completed / prog.total) * 20);
          if (onProgress) {
            onProgress({ stage: 'Embedding', percent: pct, details: `${prefix}${prog.status || `Embedded ${prog.completed}/${prog.total}`}` });
          }
        },
        onRetry: (r) => toast.showRateLimit(r.waitSeconds)
      });

      toast.clearRateLimit();

      preparedChunks.forEach((chunk, i) => {
        chunk.embedding = embeddings[i];
      });

      if (onProgress) {
        onProgress({ stage: 'Storing', percent: 92, details: `${prefix}Saving to this browser` });
      }

      await indexedDbVectorStore.add(preparedChunks);
      await refreshBm25Index();

      let summary = '';
      let suggestedQuestions = [];
      try {
        const sampleText = preparedChunks.slice(0, 3).map(c => c.text).join('\n\n').slice(0, 1800);
        const autoRes = { text: await makeLlmCall(settings.helperModel)(`From this document text, provide a 1-sentence summary and 3 direct questions a user might ask about it.
Text:
${sampleText}

Respond strictly as JSON:
{"summary": "...", "suggestedQuestions": ["Q1?", "Q2?", "Q3?"]}`) };

        const match = autoRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          summary = parsed.summary || '';
          suggestedQuestions = parsed.suggestedQuestions || [];
        }
      } catch (e) {
        // Fallback summary
        summary = `${parseResult.numPages} pages, ${preparedChunks.length} chunks.`;
        suggestedQuestions = [`What is the main topic of ${file.name}?`, `What are the key points in ${file.name}?`];
      }

      const docRecord = {
        id: docId,
        name: file.name,
        size: file.size,
        hash: fileHash,
        pagesCount: parseResult.numPages,
        chunksCount: preparedChunks.length,
        strategy: settings.chunkStrategy || 'recursive',
        chunkSize: settings.chunkSize || 512,
        chunkOverlap: settings.chunkOverlap || 64,
        summary,
        suggestedQuestions,
        createdAt: new Date().toISOString(),
        enabled: true
      };

      await db.put('documents', docRecord);
      await store.refreshDocuments();

      if (onProgress) {
        onProgress({ stage: 'Complete', percent: 100, details: `Successfully indexed ${file.name} (${preparedChunks.length} chunks)` });
      }

      toast.success(`Indexed "${file.name}" (${preparedChunks.length} chunks)`);

    } catch (err) {
      console.error('Ingestion error on file:', file.name, err);
      toast.error(`Error indexing ${file.name}: ${err.message}`);
      if (onProgress) {
        onProgress({ stage: 'Error', percent: 0, details: `Failed: ${err.message}` });
      }
    }
  }

  store.setState({ isIngesting: false });
}

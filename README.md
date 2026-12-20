# PageTalk

Ask questions about your PDFs and get answers that cite the page they came from.

**Live demo: https://rag-pdf-chat-bot.onrender.com/app.html**

The demo runs on a free server, so the first visit after a quiet period can take up to a minute to load.

![PageTalk landing page](landing.png)

![PageTalk chat workspace](chat.png)

PDFs are parsed and chunked in the browser and stored in IndexedDB. A question is matched against the chunks by keyword (BM25) and by embedding similarity, the two rankings are merged, and only the best passages are sent to Gemini to write the answer.

## Try the demo

1. Open the live demo and go to **Settings**.
2. Paste your own free Gemini API key from https://aistudio.google.com/app/apikey. It stays in your browser and is not stored on the server.
3. Upload a PDF and ask a question. Click a citation to read the source passage.

Documents, embeddings and chats are saved in your own browser, so other visitors can't see yours.

## Run it on your computer

You need Node 20 or newer and a Gemini API key.

```
npm install
cp .env.example .env     # on Windows: copy .env.example .env
npm run dev
```

Open http://localhost:3000.

The key can live in `.env` (`GEMINI_API_KEY=...`) or be pasted into the Settings page. A key saved in Settings takes priority. After editing `.env`, restart the server.

There is no build step. `server.js` serves the pages, the browser libraries (idb and pdf.js from `node_modules`) and the Gemini proxy, so nothing needs a bundler.

`npm test` runs the unit tests.

## How it fits together

```
browser                                   server                    Google
-------                                   ------                    ------
pdf.js  -> chunkers -> embeddings --------> /api/gemini/embed ------> gemini-embedding-001
                          |
                     IndexedDB (chunks, vectors, chats)
question -> BM25 + vector search -> RRF -> MMR -> prompt
                                                 --> /api/gemini/stream --> gemini-3.5-flash-lite
```

The browser never calls Google directly. Requests go through `server.js`, which adds the key from `.env` when the browser did not send one, limits requests per IP, and only accepts model names made of letters, digits, dots and dashes.

```
server.js            static files + Gemini proxy
js/core/             parsing, chunking, embeddings, retrieval, prompts
js/storage/          IndexedDB, settings, chat history
js/ui/               views and components
js/evaluation/       test sets, LLM judge, model comparison
css/                 styles
tests/               node:test unit tests
```

## Things worth knowing

- **Refusals.** If the best cosine similarity among the retrieved passages is below "Minimum similarity" (default 0.40), the app replies that it found nothing and does not call the model. If it refuses questions it should answer, lower the slider; if unrelated questions still get answers, raise it.
- **Embeddings** are 768-dimensional and normalized. Changing the embedding model means re-indexing your documents.
- **Rate limits.** Requests are throttled to the "Requests per minute" setting (default 10) and retried with backoff on 429 and 5xx responses.
- **Scanned PDFs** go through Tesseract.js, which is loaded from a CDN the first time it is needed.
- **Evaluation scores** come from an LLM judge. When the judge's reply cannot be parsed the score shows as n/a rather than a guess.
- Everything lives in one browser profile. Clearing site data removes your index.

## Troubleshooting

- *"No Gemini API key found"*: the key is missing or still the placeholder. Check `.env`, then restart `npm run dev`.
- *Port in use*: set `PORT=3001` in `.env`.
- *Request fails with 400 or 404 from Google*: the error text is shown in the toast; usually it is a model name your key cannot use.
- *"Free tier is not available for this project"*: the key belongs to a Google project without free-tier access. Create a key in a new project at https://aistudio.google.com/app/apikey.

## Author

Venkat Karthik

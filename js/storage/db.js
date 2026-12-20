import { openDB } from 'idb';

const DB_NAME = 'pagetalk_db';
const DB_VERSION = 1;

let dbPromise = null;

export async function getDatabase() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion, newVersion, transaction) {
        // Documents metadata store
        if (!db.objectStoreNames.contains('documents')) {
          const docStore = db.createObjectStore('documents', { keyPath: 'id' });
          docStore.createIndex('by_hash', 'hash', { unique: false });
          docStore.createIndex('by_created', 'createdAt', { unique: false });
        }

        // Vector & text chunks store
        if (!db.objectStoreNames.contains('chunks')) {
          const chunkStore = db.createObjectStore('chunks', { keyPath: 'id' });
          chunkStore.createIndex('by_docId', 'docId', { unique: false });
          chunkStore.createIndex('by_hash', 'hash', { unique: false });
        }

        // Embedding cache to save quota across re-indexing
        if (!db.objectStoreNames.contains('embeddingCache')) {
          db.createObjectStore('embeddingCache', { keyPath: 'hash' });
        }

        // Chat sessions store
        if (!db.objectStoreNames.contains('chatSessions')) {
          const sessionStore = db.createObjectStore('chatSessions', { keyPath: 'id' });
          sessionStore.createIndex('by_updated', 'updatedAt', { unique: false });
        }

        // Chat messages store
        if (!db.objectStoreNames.contains('messages')) {
          const messageStore = db.createObjectStore('messages', { keyPath: 'id' });
          messageStore.createIndex('by_sessionId', 'sessionId', { unique: false });
          messageStore.createIndex('by_timestamp', 'timestamp', { unique: false });
        }

        // Evaluation test sets
        if (!db.objectStoreNames.contains('testSets')) {
          db.createObjectStore('testSets', { keyPath: 'id' });
        }

        // Evaluation runs and benchmarking history
        if (!db.objectStoreNames.contains('evalRuns')) {
          const evalStore = db.createObjectStore('evalRuns', { keyPath: 'id' });
          evalStore.createIndex('by_timestamp', 'timestamp', { unique: false });
        }
      }
    });
  }
  return dbPromise;
}

export async function clearEntireDatabase() {
  const db = await getDatabase();
  const stores = ['documents', 'chunks', 'embeddingCache', 'chatSessions', 'messages', 'testSets', 'evalRuns'];
  const tx = db.transaction(stores, 'readwrite');
  for (const store of stores) {
    await tx.objectStore(store).clear();
  }
  await tx.done;
}

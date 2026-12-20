import { getDatabase } from './db.js';
import { generateId } from '../utils/id.js';

class HistoryStore {
  async getSessions() {
    const db = await getDatabase();
    const sessions = await db.getAll('chatSessions');
    return sessions.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  async createSession(title = 'New chat') {
    const db = await getDatabase();
    const session = {
      id: generateId('chat'),
      title,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pinned: false,
      messageCount: 0
    };
    await db.put('chatSessions', session);
    return session;
  }

  async updateSession(id, updates) {
    const db = await getDatabase();
    const session = await db.get('chatSessions', id);
    if (!session) return null;
    const updated = {
      ...session,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    await db.put('chatSessions', updated);
    return updated;
  }

  async deleteSession(sessionId) {
    const db = await getDatabase();
    const tx = db.transaction(['chatSessions', 'messages'], 'readwrite');
    await tx.objectStore('chatSessions').delete(sessionId);

    // Delete messages with matching sessionId
    const msgStore = tx.objectStore('messages');
    const index = msgStore.index('by_sessionId');
    let cursor = await index.openCursor(sessionId);
    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
    await tx.done;
  }

  async getMessages(sessionId) {
    const db = await getDatabase();
    const index = db.transaction('messages').store.index('by_sessionId');
    const messages = await index.getAll(sessionId);
    return messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  }

  async addMessage(sessionId, messageData) {
    const db = await getDatabase();
    const message = {
      id: messageData.id || generateId('msg'),
      sessionId,
      role: messageData.role, // 'user' | 'assistant'
      text: messageData.text,
      citations: messageData.citations || [],
      telemetry: messageData.telemetry || {},
      feedback: messageData.feedback || null,
      timestamp: messageData.timestamp || new Date().toISOString()
    };
    await db.put('messages', message);

    // Update session updatedAt and messageCount
    const session = await db.get('chatSessions', sessionId);
    if (session) {
      session.updatedAt = new Date().toISOString();
      session.messageCount = (session.messageCount || 0) + 1;
      if (session.messageCount === 1 && message.role === 'user') {
        // Auto-generate session title from first user query
        session.title = message.text.slice(0, 36) + (message.text.length > 36 ? '...' : '');
      }
      await db.put('chatSessions', session);
    }

    return message;
  }

  async updateMessageFeedback(messageId, feedback) {
    const db = await getDatabase();
    const msg = await db.get('messages', messageId);
    if (!msg) return null;
    msg.feedback = feedback;
    await db.put('messages', msg);
    return msg;
  }
}

export const historyStore = new HistoryStore();

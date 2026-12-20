import { settingsStore } from '../storage/settingsStore.js';
import { historyStore } from '../storage/historyStore.js';
import { getDatabase } from '../storage/db.js';

class AppStore {
  constructor() {
    this.state = {
      activeView: 'chat', // 'chat' | 'documents' | 'evaluation' | 'settings'
      currentSession: null,
      sessions: [],
      messages: [],
      documents: [],
      selectedDocScope: [], // empty = all documents
      inspectorOpen: true,
      activeInspectorData: {
        query: '',
        chunks: [],
        highlightDoc: null,
        highlightPage: null
      },
      settings: settingsStore.getAll(),
      isStreaming: false,
      isIngesting: false
    };

    this.listeners = new Set();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // keys: the state keys that changed, or null for "everything" (initial load)
  notify(keys = null) {
    for (const listener of this.listeners) {
      try {
        listener(this.state, keys);
      } catch (err) {
        console.error('State listener error:', err);
      }
    }
  }

  getState() {
    return this.state;
  }

  setState(updates) {
    this.state = { ...this.state, ...updates };
    this.notify(Object.keys(updates));
  }

  setView(viewName) {
    this.setState({ activeView: viewName });
  }

  toggleInspector(force = null) {
    const next = force !== null ? force : !this.state.inspectorOpen;
    this.setState({ inspectorOpen: next });
  }

  setInspectorData(data) {
    this.setState({
      activeInspectorData: { ...this.state.activeInspectorData, ...data },
      inspectorOpen: true
    });
  }

  async loadInitialData() {
    const db = await getDatabase();
    const docs = await db.getAll('documents');
    this.state.documents = docs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const sessions = await historyStore.getSessions();
    this.state.sessions = sessions;

    if (sessions.length > 0) {
      this.state.currentSession = sessions[0];
      this.state.messages = await historyStore.getMessages(sessions[0].id);
    } else {
      const newSession = await historyStore.createSession('New chat');
      this.state.sessions = [newSession];
      this.state.currentSession = newSession;
      this.state.messages = [];
    }

    this.notify();
  }

  async switchSession(sessionId) {
    const session = this.state.sessions.find(s => s.id === sessionId);
    if (!session) return;
    const messages = await historyStore.getMessages(sessionId);
    this.setState({
      currentSession: session,
      messages: messages,
      activeView: 'chat'
    });
  }

  async createNewSession() {
    const newSession = await historyStore.createSession('New chat');
    const sessions = [newSession, ...this.state.sessions];
    this.setState({
      sessions,
      currentSession: newSession,
      messages: [],
      activeView: 'chat'
    });
    return newSession;
  }

  async refreshDocuments() {
    const db = await getDatabase();
    const docs = await db.getAll('documents');
    this.setState({
      documents: docs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    });
  }
}

export const store = new AppStore();

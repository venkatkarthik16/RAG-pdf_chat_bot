import { store } from '../store.js';
import { icons } from '../icons.js';
import { historyStore } from '../../storage/historyStore.js';
import { toast } from '../toast.js';
import { settingsStore } from '../../storage/settingsStore.js';
import { sanitizeHtml } from '../../utils/fileHelpers.js';

export class SidebarComponent {
  constructor(containerElement) {
    this.container = containerElement;
    this.searchQuery = '';
    this.unsubscribe = store.subscribe((state, keys) => {
      if (!keys || ['sessions', 'currentSession', 'activeView', 'documents', 'settings'].some((k) => keys.includes(k))) this.render();
    });
  }

  render() {
    if (!this.container) return;
    const state = store.getState();
    const activeView = state.activeView;
    const currentSessionId = state.currentSession?.id;
    const docCount = state.documents?.length || 0;

    // Filter sessions
    const filteredSessions = state.sessions.filter(s => {
      if (!this.searchQuery) return true;
      return s.title?.toLowerCase().includes(this.searchQuery.toLowerCase());
    });

    this.container.innerHTML = `
      <div class="sidebar-header">
        <a href="index.html" class="pagetalk-brand-box-3d" title="Go to PageTalk Home" style="width: 100%;">
          <div class="pagetalk-brand-cube">P</div>
          <div class="pagetalk-brand-text-wrap">
            <div class="pagetalk-brand-title">
              PageTalk
              <span class="pagetalk-brand-pill">v1.0</span>
            </div>
            <div class="pagetalk-brand-sub">
              <span class="pagetalk-pulse-dot"></span>
              <span>Local RAG Studio</span>
            </div>
          </div>
        </a>
      </div>

      <div class="sidebar-action-bar">
        <button type="button" class="btn btn-primary new-chat-btn" style="width: 100%; justify-content: space-between;">
          <span style="display: flex; align-items: center; gap: 8px;">
            ${icons.plus} New chat
          </span>
          <span class="mono" style="font-size: 0.7rem; opacity: 0.8;">Alt+N</span>
        </button>
      </div>

      <div class="sidebar-nav">
        <button type="button" class="nav-item ${activeView === 'chat' ? 'active' : ''}" data-view="chat">
          ${icons.messageSquare}
          <span>Chat</span>
        </button>
        <button type="button" class="nav-item ${activeView === 'documents' ? 'active' : ''}" data-view="documents">
          ${icons.fileText}
          <span style="flex: 1; text-align: left;">Documents</span>
          <span class="badge ${docCount > 0 ? 'badge-accent' : 'badge-default'}" style="font-size: 0.7rem;">${docCount}</span>
        </button>
        <button type="button" class="nav-item ${activeView === 'evaluation' ? 'active' : ''}" data-view="evaluation">
          ${icons.chartBar}
          <span>Evaluation</span>
        </button>
        <button type="button" class="nav-item ${activeView === 'settings' ? 'active' : ''}" data-view="settings">
          ${icons.settings}
          <span>Settings</span>
        </button>
      </div>

      <div class="sidebar-history-section">
        <div class="history-header">
          <span class="history-title">Chats</span>
          <span style="font-size: 0.72rem; color: var(--text-tertiary);">${filteredSessions.length}</span>
        </div>

        <div class="history-search">
          <input type="text" class="input-field history-search-input" placeholder="Search chats" value="${sanitizeHtml(this.searchQuery)}" style="font-size: 0.8rem; padding: 4px 8px;" />
        </div>

        <div class="history-list">
          ${filteredSessions.length === 0 ? `
            <div style="padding: 16px 8px; text-align: center; color: var(--text-tertiary); font-size: 0.8rem;">
              No chats found
            </div>
          ` : filteredSessions.map(session => `
            <div class="history-item ${session.id === currentSessionId ? 'active' : ''}" data-session-id="${session.id}">
              <div class="history-item-title">
                ${session.pinned ? '<span style="color: var(--accent-primary); margin-right: 4px;">&bull;</span>' : ''}
                ${sanitizeHtml(session.title || 'Untitled chat')}
              </div>
              <div class="history-item-actions">
                <button type="button" class="btn btn-ghost btn-sm btn-icon pin-session-btn" title="${session.pinned ? 'Unpin' : 'Pin'}" data-id="${session.id}">
                  ${icons.pin}
                </button>
                <button type="button" class="btn btn-ghost btn-sm btn-icon delete-session-btn" title="Delete chat" data-id="${session.id}">
                  ${icons.trash}
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="sidebar-footer" style="display: flex; flex-direction: column; gap: 8px;">
        <div style="display: flex; align-items: center; justify-content: space-between; width: 100%;">
          <span>PageTalk</span>
          <button type="button" class="btn btn-ghost btn-sm toggle-theme-btn" title="Toggle Theme">
            ${settingsStore.get('theme') === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
        <div style="display: flex; align-items: center; justify-content: center; gap: 8px; padding-top: 6px; border-top: 1px solid var(--border-subtle); width: 100%; font-size: 0.74rem;">
          <a href="https://github.com/Venkatkarthik16" target="_blank" rel="noopener noreferrer" style="color: var(--text-secondary); text-decoration: none;" title="GitHub: Venkatkarthik16">GitHub</a>
          <span style="opacity: 0.3;">&bull;</span>
          <a href="https://www.linkedin.com/in/venktkarthik16/" target="_blank" rel="noopener noreferrer" style="color: var(--text-secondary); text-decoration: none;" title="LinkedIn: Venktkarthik16">LinkedIn</a>
          <span style="opacity: 0.3;">&bull;</span>
          <a href="https://www.instagram.com/venkatkarthik16/" target="_blank" rel="noopener noreferrer" style="color: var(--text-secondary); text-decoration: none;" title="Instagram: @venkatkarthik16">Instagram</a>
          <span style="opacity: 0.3;">&bull;</span>
          <a href="mailto:22kvkarthik22@gmail.com" style="color: var(--text-secondary); text-decoration: none;" title="Email: 22kvkarthik22@gmail.com">Email</a>
        </div>
      </div>
    `;

    // Event Bindings
    this.container.querySelector('.new-chat-btn').onclick = async () => {
      await store.createNewSession();
    };

    const navButtons = this.container.querySelectorAll('.nav-item');
    navButtons.forEach(btn => {
      btn.onclick = () => {
        store.setView(btn.dataset.view);
      };
    });

    const searchInput = this.container.querySelector('.history-search-input');
    searchInput.oninput = (e) => {
      this.searchQuery = e.target.value;
      this.render();
      const box = this.container.querySelector('.history-search-input');
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    };

    const sessionItems = this.container.querySelectorAll('.history-item');
    sessionItems.forEach(item => {
      item.onclick = (e) => {
        if (e.target.closest('.history-item-actions')) return;
        store.switchSession(item.dataset.sessionId);
      };
    });

    const pinButtons = this.container.querySelectorAll('.pin-session-btn');
    pinButtons.forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const session = state.sessions.find(s => s.id === id);
        if (session) {
          await historyStore.updateSession(id, { pinned: !session.pinned });
          const updatedSessions = await historyStore.getSessions();
          store.setState({ sessions: updatedSessions });
        }
      };
    });

    const deleteButtons = this.container.querySelectorAll('.delete-session-btn');
    deleteButtons.forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        if (confirm('Delete this chat?')) {
          await historyStore.deleteSession(id);
          const updatedSessions = await historyStore.getSessions();
          if (state.currentSession?.id === id) {
            if (updatedSessions.length > 0) {
              await store.switchSession(updatedSessions[0].id);
            } else {
              await store.createNewSession();
            }
          }
          store.setState({ sessions: updatedSessions });
          toast.info('Chat deleted');
        }
      };
    });

    const themeBtn = this.container.querySelector('.toggle-theme-btn');
    themeBtn.onclick = () => {
      const next = settingsStore.get('theme') === 'dark' ? 'light' : 'dark';
      settingsStore.save({ theme: next });
      document.documentElement.setAttribute('data-theme', next);
      store.setState({ settings: settingsStore.getAll() });
    };
  }
}

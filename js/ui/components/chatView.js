import { store } from '../store.js';
import { historyStore } from '../../storage/historyStore.js';
import { settingsStore } from '../../storage/settingsStore.js';
import { retrieveContext } from '../../core/retrieval/index.js';
import { makeClient, makeEmbedder, makeLlmCall } from '../../core/services.js';
import { buildRagPrompt } from '../../core/generation/promptBuilder.js';
import { renderMessageBubble } from './messageBubble.js';
import { icons } from '../icons.js';
import { toast } from '../toast.js';
import { countTokens } from '../../utils/tokenCounter.js';
import { sanitizeHtml } from '../../utils/fileHelpers.js';

const NOT_FOUND = 'I could not find information regarding this in your uploaded documents.';

export class ChatViewComponent {
  constructor(containerElement, onOpenInspectorWithDoc = null) {
    this.container = containerElement;
    this.onOpenInspectorWithDoc = onOpenInspectorWithDoc;
    this.unsubscribe = store.subscribe((state, keys) => {
      if (!keys || ['messages', 'currentSession', 'documents'].some((k) => keys.includes(k))) this.render();
    });
  }

  destroy() {
    this.unsubscribe?.();
  }

  $(selector) {
    return this.container.querySelector(selector);
  }

  render() {
    if (!this.container) return;
    const { messages = [], documents: docs = [], selectedDocScope: scope = [], isStreaming } = store.getState();

    const options = docs
      .map((d) => `<option value="${sanitizeHtml(d.id)}" ${scope.includes(d.id) ? 'selected' : ''}>${sanitizeHtml(d.name)}</option>`)
      .join('');

    this.container.innerHTML = `
      <div class="chat-view">
        <div class="chat-messages" id="chat-messages-container">
          <div class="chat-thread-container" id="chat-thread">
            ${messages.length === 0 ? this.renderEmptyState(docs) : ''}
          </div>
        </div>

        <div class="chat-input-bar">
          <div class="chat-input-container">
            <div class="chat-input-top-bar">
              <div class="scope-selector">
                <span class="scope-label">Search in</span>
                <select class="select-field scope-select" id="chat-scope-select">
                  <option value="all" ${scope.length === 0 ? 'selected' : ''}>All documents (${docs.length})</option>
                  ${options}
                </select>
              </div>
              <div class="chat-shortcuts-hint">Enter to send, Shift+Enter for a new line</div>
            </div>

            <textarea id="chat-textarea" class="chat-textarea" rows="2"
              placeholder="${docs.length === 0 ? 'Add a PDF first, then ask about it' : 'Ask something about your documents'}"></textarea>

            <div class="chat-input-bottom-bar">
              <div id="suggested-followups" class="followups-container"></div>
              <button type="button" class="btn btn-primary btn-sm send-btn" id="chat-send-btn" ${isStreaming ? 'disabled' : ''}>
                ${icons.send} Send
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    const thread = this.$('#chat-thread');
    messages.forEach((msg) => thread.appendChild(renderMessageBubble(msg, () => this.regenerate())));
    if (messages.length > 0) this.scrollToBottom();

    thread.querySelectorAll('.citation-chip').forEach((chip) => {
      chip.onclick = (e) => {
        e.preventDefault();
        this.onOpenInspectorWithDoc?.(decodeURIComponent(chip.dataset.citationDoc), chip.dataset.citationPage);
      };
    });

    this.container.querySelectorAll('.starter-question-btn').forEach((btn) => {
      btn.onclick = () => this.send(btn.dataset.question);
    });

    this.$('#chat-scope-select').onchange = (e) => {
      store.setState({ selectedDocScope: e.target.value === 'all' ? [] : [e.target.value] });
    };

    const textarea = this.$('#chat-textarea');
    textarea.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.send();
      }
    };
    this.$('#chat-send-btn').onclick = () => this.send();

    const upload = this.$('#btn-empty-upload');
    if (upload) {
      upload.onclick = () => {
        const input = document.getElementById('global-pdf-file-input');
        if (input) input.click();
        else store.setView('documents');
      };
    }
  }

  renderEmptyState(docs) {
    if (docs.length === 0) {
      return `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">${icons.fileText}</div>
          <h2 class="chat-empty-title">Add a PDF to get started</h2>
          <p class="chat-empty-subtitle">Contracts, papers, manuals. Answers cite the page they came from.</p>
          <button type="button" class="btn btn-primary" id="btn-empty-upload" style="margin-top: 14px;">
            ${icons.upload} Upload PDF
          </button>
        </div>
      `;
    }

    const questions = docs.flatMap((d) => d.suggestedQuestions || []).slice(0, 4);
    return `
      <div class="chat-empty-state">
        <div class="chat-empty-icon">${icons.fileText}</div>
        <h2 class="chat-empty-title">Ask about your documents</h2>
        <p class="chat-empty-subtitle">${docs.length} document${docs.length > 1 ? 's' : ''} indexed.</p>
        ${questions.length ? `
          <div class="starter-questions-grid" style="margin-top: 16px;">
            ${questions.map((q) => `<button type="button" class="starter-question-btn" data-question="${sanitizeHtml(q)}">${sanitizeHtml(q)}</button>`).join('')}
          </div>` : ''}
      </div>
    `;
  }

  // Which documents a question may search. Switched-off documents are skipped.
  searchScope() {
    const { documents, selectedDocScope } = store.getState();
    if (selectedDocScope.length > 0) return selectedDocScope;
    const enabled = documents.filter((d) => d.enabled !== false).map((d) => d.id);
    return enabled.length < documents.length ? enabled : null;
  }

  async regenerate() {
    const messages = store.getState().messages;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) await this.send(lastUser.text, { regenerate: true });
  }

  async send(question = null, { regenerate = false } = {}) {
    const textarea = this.$('#chat-textarea');
    const text = (question ?? textarea?.value ?? '').trim();
    if (!text || store.getState().isStreaming) return;

    if (!settingsStore.hasUsableCredentials()) {
      toast.error('Add a Gemini API key in Settings, or set GEMINI_API_KEY in .env and restart.');
      store.setView('settings');
      return;
    }

    const { documents, currentSession } = store.getState();
    if (documents.length === 0) {
      toast.warning('Add a PDF first.');
      return;
    }
    const scope = this.searchScope();
    if (scope && scope.length === 0) {
      toast.warning('All documents are switched off. Turn one on in Documents.');
      return;
    }
    if (!currentSession) return;

    const sessionId = currentSession.id;
    if (!regenerate) {
      if (textarea) textarea.value = '';
      await historyStore.addMessage(sessionId, { role: 'user', text });
    }

    const all = await historyStore.getMessages(sessionId);
    const lastUserIndex = all.map((m) => m.role).lastIndexOf('user');
    const history = all.slice(0, lastUserIndex);
    store.setState({ messages: all, isStreaming: true });

    // setState re-rendered the view, so look the thread up again
    const row = document.createElement('div');
    row.className = 'message-row assistant';
    row.innerHTML = '<div class="message-bubble"><div class="streaming-text status-text">Searching your documents...</div></div>';
    this.$('#chat-thread').appendChild(row);
    this.scrollToBottom();

    const settings = settingsStore.getAll();
    const client = makeClient();

    try {
      const retrieval = await retrieveContext(text, {
        embedder: makeEmbedder(),
        settings,
        recentHistory: history.slice(-5),
        documentScope: scope,
        llmCall: makeLlmCall(settings.helperModel)
      });

      store.setInspectorData({
        query: text,
        chunks: retrieval.chunks,
        highlightDoc: retrieval.chunks[0]?.docName,
        highlightPage: retrieval.chunks[0]?.pageNumber || 1
      });

      let answer;
      let usage = {};
      let generationMs = 0;

      if (retrieval.lowConfidence) {
        answer = NOT_FOUND;
      } else {
        const { systemInstruction, contents } = buildRagPrompt(text, retrieval.chunks, history);
        const target = row.querySelector('.streaming-text');
        target.classList.remove('status-text');
        target.textContent = '';

        const started = performance.now();
        const result = await client.stream({
          model: settings.generationModel,
          systemInstruction,
          contents,
          generationConfig: {
            temperature: settings.temperature,
            topP: settings.topP,
            maxOutputTokens: settings.maxOutputTokens
          },
          onChunk: ({ fullText }) => {
            target.textContent = fullText;
            this.scrollToBottom();
          },
          onRetry: (r) => toast.showRateLimit(r.waitSeconds)
        });
        toast.clearRateLimit();

        answer = result.fullText;
        usage = result.usageMetadata || {};
        generationMs = Math.round(performance.now() - started);
      }

      await historyStore.addMessage(sessionId, {
        role: 'assistant',
        text: answer,
        telemetry: {
          model: retrieval.lowConfidence ? null : settings.generationModel,
          totalTimeMs: retrieval.retrievalTimeMs + generationMs,
          retrievalTimeMs: retrieval.retrievalTimeMs,
          generationTimeMs: generationMs,
          tokensIn: usage.promptTokenCount || countTokens(text),
          tokensOut: usage.candidatesTokenCount || countTokens(answer),
          chunksCount: retrieval.chunks.length,
          lowConfidence: retrieval.lowConfidence
        }
      });

      store.setState({ messages: await historyStore.getMessages(sessionId), isStreaming: false });

      if (!retrieval.lowConfidence) this.suggestFollowups(text, answer);
    } catch (err) {
      console.error('Chat error:', err);
      toast.clearRateLimit();
      toast.error(`Could not get an answer: ${err.message}`);
      row.remove();
      store.setState({ isStreaming: false });
    }
  }

  async suggestFollowups(question, answer) {
    const slot = this.$('#suggested-followups');
    if (!slot) return;

    try {
      const raw = await makeLlmCall(settingsStore.get('helperModel'))(
        `Suggest 2 short follow-up questions a reader might ask next.\nQuestion: "${question}"\nAnswer: "${answer.slice(0, 400)}"\n\nReply with only a JSON array of strings.`
      );
      const match = raw.match(/\[[\s\S]*\]/);
      if (!match) return;

      const questions = JSON.parse(match[0]).filter((q) => typeof q === 'string').slice(0, 2);
      slot.innerHTML = questions
        .map((q) => `<button type="button" class="followup-chip" data-question="${sanitizeHtml(q)}">${sanitizeHtml(q)}</button>`)
        .join('');
      slot.querySelectorAll('.followup-chip').forEach((btn) => {
        btn.onclick = () => this.send(btn.dataset.question);
      });
    } catch {
      // suggestions are optional
    }
  }

  scrollToBottom() {
    const el = this.$('#chat-messages-container');
    if (el) el.scrollTop = el.scrollHeight;
  }
}

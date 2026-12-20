import { renderMarkdown } from '../../core/generation/citationFormatter.js';
import { sanitizeHtml } from '../../utils/fileHelpers.js';
import { icons } from '../icons.js';
import { historyStore } from '../../storage/historyStore.js';
import { toast } from '../toast.js';

export function renderMessageBubble(msg, onRegenerate = null, onOpenInspector = null) {
  const isUser = msg.role === 'user';
  const row = document.createElement('div');
  row.className = `message-row ${isUser ? 'user' : 'assistant'}`;
  row.dataset.msgId = msg.id;

  if (isUser) {
    row.innerHTML = `
      <div class="message-bubble">
        ${sanitizeHtml(msg.text)}
      </div>
    `;
    return row;
  }

  // Assistant bubble
  const renderedContent = renderMarkdown(msg.text);
  const telemetry = msg.telemetry || {};
  const feedback = msg.feedback || null;

  row.innerHTML = `
    <div class="message-bubble">
      <div class="bubble-content">${renderedContent}</div>

      ${telemetry.lowConfidence ? `
        <div class="ungrounded-notice">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink: 0; margin-top: 1px;">
            <circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <div>
            <strong>Low retrieval confidence:</strong> Evidence in indexed documents was sparse. Claims above should be verified against sources.
          </div>
        </div>
      ` : ''}

      <div class="message-meta">
        ${telemetry.model ? `<span class="meta-item"><span class="badge badge-default mono">${telemetry.model}</span></span>` : ''}
        ${telemetry.totalTimeMs ? `<span class="meta-item mono">${(telemetry.totalTimeMs / 1000).toFixed(2)}s total</span>` : ''}
        ${telemetry.retrievalTimeMs ? `<span class="meta-item mono">${telemetry.retrievalTimeMs}ms ret</span>` : ''}
        ${telemetry.chunksCount ? `<span class="meta-item mono">${telemetry.chunksCount} chunks</span>` : ''}
        ${telemetry.tokensOut ? `<span class="meta-item mono">${telemetry.tokensOut} tok</span>` : ''}

        <div class="message-actions">
          <button type="button" class="btn btn-ghost btn-sm btn-icon copy-btn" title="Copy response" aria-label="Copy">
            ${icons.copy}
          </button>
          ${onRegenerate ? `
            <button type="button" class="btn btn-ghost btn-sm btn-icon regen-btn" title="Regenerate" aria-label="Regenerate">
              ${icons.refresh}
            </button>
          ` : ''}
          <button type="button" class="btn btn-ghost btn-sm btn-icon thumb-up-btn ${feedback?.rating === 'up' ? 'text-accent' : ''}" title="Good response" aria-label="Helpful">
            ${icons.thumbsUp}
          </button>
          <button type="button" class="btn btn-ghost btn-sm btn-icon thumb-down-btn ${feedback?.rating === 'down' ? 'text-danger' : ''}" title="Poor response" aria-label="Unhelpful">
            ${icons.thumbsDown}
          </button>
        </div>
      </div>

      <div class="feedback-flyout" style="display: none; padding-top: 6px;">
        <span style="font-size: 0.72rem; color: var(--text-tertiary); margin-right: 6px;">Reason:</span>
        <button type="button" class="feedback-tag-btn" data-tag="incorrect">Incorrect</button>
        <button type="button" class="feedback-tag-btn" data-tag="incomplete">Incomplete</button>
        <button type="button" class="feedback-tag-btn" data-tag="not_grounded">Not grounded</button>
        <button type="button" class="feedback-tag-btn" data-tag="irrelevant">Irrelevant</button>
      </div>
    </div>
  `;

  // Attach event handlers
  const copyBtn = row.querySelector('.copy-btn');
  copyBtn.onclick = () => {
    navigator.clipboard.writeText(msg.text);
    toast.success('Response copied to clipboard');
  };

  const regenBtn = row.querySelector('.regen-btn');
  if (regenBtn && onRegenerate) {
    regenBtn.onclick = () => onRegenerate(msg);
  }

  const thumbUpBtn = row.querySelector('.thumb-up-btn');
  const thumbDownBtn = row.querySelector('.thumb-down-btn');
  const feedbackFlyout = row.querySelector('.feedback-flyout');

  thumbUpBtn.onclick = async () => {
    await historyStore.updateMessageFeedback(msg.id, { rating: 'up', timestamp: new Date().toISOString() });
    thumbUpBtn.style.color = 'var(--color-success)';
    thumbDownBtn.style.color = '';
    feedbackFlyout.style.display = 'none';
    toast.success('Feedback recorded');
  };

  thumbDownBtn.onclick = () => {
    thumbDownBtn.style.color = 'var(--color-danger)';
    thumbUpBtn.style.color = '';
    feedbackFlyout.style.display = 'flex';
  };

  const tagButtons = row.querySelectorAll('.feedback-tag-btn');
  tagButtons.forEach(btn => {
    btn.onclick = async () => {
      const tag = btn.dataset.tag;
      await historyStore.updateMessageFeedback(msg.id, {
        rating: 'down',
        tag,
        timestamp: new Date().toISOString()
      });
      btn.classList.add('selected');
      toast.info(`Feedback recorded: ${tag}`);
      setTimeout(() => { feedbackFlyout.style.display = 'none'; }, 600);
    };
  });

  return row;
}

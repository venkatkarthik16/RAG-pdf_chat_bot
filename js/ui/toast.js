import { sanitizeHtml } from '../utils/fileHelpers.js';

class ToastManager {
  constructor() {
    this.container = null;
    this.activeRateLimitToast = null;
  }

  ensureContainer() {
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    }
  }

  show(message, type = 'info', durationMs = 4000) {
    this.ensureContainer();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div style="flex: 1; line-height: 1.4;">${sanitizeHtml(String(message))}</div>
      <button type="button" class="btn btn-ghost btn-sm btn-icon" style="opacity: 0.6;" aria-label="Dismiss">&times;</button>
    `;

    const dismissBtn = toast.querySelector('button');
    dismissBtn.onclick = () => this.dismiss(toast);

    this.container.appendChild(toast);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(toast), durationMs);
    }

    return toast;
  }

  success(msg, duration) { return this.show(msg, 'success', duration); }
  error(msg, duration = 6000) { return this.show(msg, 'error', duration); }
  warning(msg, duration) { return this.show(msg, 'warning', duration); }
  info(msg, duration) { return this.show(msg, 'info', duration); }

  showRateLimit(secondsRemaining) {
    this.ensureContainer();
    if (!this.activeRateLimitToast) {
      this.activeRateLimitToast = document.createElement('div');
      this.activeRateLimitToast.className = 'toast toast-warning';
      this.container.appendChild(this.activeRateLimitToast);
    }
    this.activeRateLimitToast.innerHTML = `
      <div style="flex: 1; font-weight: 500;">
        Rate limited by Gemini. Retrying in <span style="font-family: var(--font-mono); font-weight: 700;">${secondsRemaining}s</span>...
      </div>
    `;
  }

  clearRateLimit() {
    if (this.activeRateLimitToast) {
      this.dismiss(this.activeRateLimitToast);
      this.activeRateLimitToast = null;
    }
  }

  dismiss(toast) {
    if (!toast || !toast.parentNode) return;
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.2s ease-out';
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 200);
  }
}

export const toast = new ToastManager();

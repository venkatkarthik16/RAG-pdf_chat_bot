export class Modal {
  constructor({ title = '', bodyHtml = '', footerHtml = '', onClose = null } = {}) {
    this.title = title;
    this.bodyHtml = bodyHtml;
    this.footerHtml = footerHtml;
    this.onClose = onClose;
    this.overlay = null;
  }

  render() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-overlay';
    this.overlay.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 style="font-family: var(--font-serif); font-size: 1.15rem;">${this.title}</h3>
          <button type="button" class="btn btn-ghost btn-icon close-btn" aria-label="Close modal">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div class="modal-body">${this.bodyHtml}</div>
        ${this.footerHtml ? `<div class="modal-footer">${this.footerHtml}</div>` : ''}
      </div>
    `;

    this.overlay.querySelector('.close-btn').onclick = () => this.close();
    this.overlay.onclick = (e) => {
      if (e.target === this.overlay) this.close();
    };

    document.body.appendChild(this.overlay);
    // Trigger animation
    requestAnimationFrame(() => this.overlay.classList.add('open'));

    // Esc keyboard handler
    this.escHandler = (e) => {
      if (e.key === 'Escape') this.close();
    };
    window.addEventListener('keydown', this.escHandler);

    return this.overlay;
  }

  close() {
    if (!this.overlay) return;
    this.overlay.classList.remove('open');
    window.removeEventListener('keydown', this.escHandler);
    setTimeout(() => {
      if (this.overlay && this.overlay.parentNode) {
        this.overlay.parentNode.removeChild(this.overlay);
      }
      this.overlay = null;
      if (this.onClose) this.onClose();
    }, 200);
  }
}

import { store } from './store.js';
import { ChatViewComponent } from './components/chatView.js';
import { UploadDropzoneComponent } from './components/uploadDropzone.js';
import { DocumentListComponent } from './components/documentList.js';
import { EvalDashboardComponent } from './components/evalDashboard.js';
import { SettingsPanelComponent } from './components/settingsPanel.js';

export class AppRouter {
  constructor(mainContainerElement, { onOpenInspectorWithDoc = null } = {}) {
    this.container = mainContainerElement;
    this.onOpenInspectorWithDoc = onOpenInspectorWithDoc;
    this.currentViewInstance = null;
    this.lastRenderedView = null;

    store.subscribe((state, keys) => {
      if (keys && !keys.includes('activeView')) return;
      if (this.lastRenderedView !== state.activeView) this.renderView(state.activeView);
    });
  }

  renderView(viewName) {
    if (!this.container) return;
    // Views subscribe to the store, so the old one must unhook before it is replaced
    this.currentViewInstance?.destroy?.();
    this.currentViewInstance = null;
    this.container.innerHTML = '';
    this.lastRenderedView = viewName;

    // Update title in header if present
    const headerTitle = document.querySelector('#view-title-text');
    if (headerTitle) {
      const titles = {
        chat: 'Document chat',
        documents: 'Documents',
        evaluation: 'Evaluation',
        settings: 'Settings'
      };
      headerTitle.textContent = titles[viewName] || 'PageTalk';
    }

    if (viewName === 'chat') {
      this.currentViewInstance = new ChatViewComponent(this.container, this.onOpenInspectorWithDoc);
      this.currentViewInstance.render();
    } else if (viewName === 'documents') {
      const wrapper = document.createElement('div');
      wrapper.className = 'documents-view';
      wrapper.innerHTML = `
        <div class="documents-header">
          <div class="documents-header-text">
            <h2>Documents</h2>
            <p>Add PDFs here. They are split into chunks and indexed in this browser.</p>
          </div>
        </div>
        <div id="dropzone-slot"></div>
        <div id="doclist-slot" style="margin-top: 24px;"></div>
      `;
      this.container.appendChild(wrapper);

      new UploadDropzoneComponent(wrapper.querySelector('#dropzone-slot'), () => {
        store.refreshDocuments();
      }).render();

      this.currentViewInstance = new DocumentListComponent(wrapper.querySelector('#doclist-slot'));
      this.currentViewInstance.render();
    } else if (viewName === 'evaluation') {
      this.currentViewInstance = new EvalDashboardComponent(this.container);
      this.currentViewInstance.render();
    } else if (viewName === 'settings') {
      this.currentViewInstance = new SettingsPanelComponent(this.container);
      this.currentViewInstance.render();
    }
  }
}

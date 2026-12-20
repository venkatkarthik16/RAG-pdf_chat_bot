export class StreamRenderer {
  constructor(containerElement, onDone = null) {
    this.container = containerElement;
    this.onDone = onDone;
    this.fullText = '';
    this.renderedLength = 0;
    this.animFrame = null;
  }

  append(chunkText) {
    this.fullText += chunkText;
  }

  finish() {
    if (this.onDone) this.onDone(this.fullText);
  }
}

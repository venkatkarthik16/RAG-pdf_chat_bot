export function cleanDocumentText(text) {
  if (!text || typeof text !== 'string') return '';

  let cleaned = text.replace(/\r\n?/g, '\n');

  cleaned = cleaned.replace(/(\b\w+)-\s*\n\s*(\w+\b)/g, '$1$2');

  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ');

  cleaned = cleaned.replace(/^\s*(?:page\s*\d+\s*(?:of|\/)\s*\d+|\d+\s*\/\s*\d+)\s*$/gim, '');

  cleaned = cleaned.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n');
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');

  // Detect overt adversarial injection tokens and neutralize them safely
  cleaned = neutralizeInjectionAttempts(cleaned);

  return cleaned.trim();
}

export function neutralizeInjectionAttempts(text) {
  const adversarialPatterns = [
    /ignore\s+(?:all\s+)?previous\s+instructions/gi,
    /system\s*prompt\s*override/gi,
    /you\s+are\s+now\s+in\s+developer\s+mode/gi,
    /<\|im_start\|>/gi,
    /<\|im_end\|>/gi,
    /\[INST\]/gi,
    /\[\/INST\]/gi
  ];

  let safe = text;
  for (const pattern of adversarialPatterns) {
    safe = safe.replace(pattern, (match) => `[SANITIZED_TEXT: "${match}"]`);
  }
  return safe;
}

import { chunkFixedSize } from './fixedSize.js';
import { chunkRecursive } from './recursive.js';
import { chunkSentence } from './sentence.js';
import { chunkParagraph } from './paragraph.js';
import { chunkPageBased } from './pageBased.js';
import { chunkSemantic } from './semantic.js';
import { chunkParentChild } from './parentChild.js';

export const chunkerRegistry = {
  recursive: chunkRecursive,
  fixedSize: chunkFixedSize,
  sentence: chunkSentence,
  paragraph: chunkParagraph,
  pageBased: chunkPageBased,
  semantic: chunkSemantic,
  parentChild: chunkParentChild
};

export function chunkPages(strategy = 'recursive', pages, options = {}) {
  const chunker = chunkerRegistry[strategy] || chunkerRegistry.recursive;
  return chunker(pages, options);
}

const FOLLOW_UP = /^(what about|tell me more|how does it|why is that|the second one|and that|why\?|elaborate|compare them|how so)\b/i;

function looksLikeFollowUp(query) {
  const q = query.trim();
  return FOLLOW_UP.test(q) || q.split(/\s+/).length <= 4 || /\b(it|they|them|this|that|those|these)\b/i.test(q);
}

// Only spends an API call when the question probably depends on earlier turns
export async function rewriteQuery(query, recentHistory = [], llmCall = null) {
  if (!query || recentHistory.length === 0 || !looksLikeFollowUp(query)) return query;

  if (llmCall) {
    try {
      const history = recentHistory
        .slice(-4)
        .map((m) => `${m.role.toUpperCase()}: ${m.text}`)
        .join('\n');

      const rewritten = await llmCall(
        `Rewrite the follow-up question as a standalone search query that names the entities it refers to. Reply with the query only.\n\nConversation:\n${history}\n\nFollow-up: ${query}\n\nStandalone query:`
      );
      if (rewritten && rewritten.trim().length > 2) return rewritten.trim().replace(/^["']|["']$/g, '');
    } catch (err) {
      console.warn('Query rewrite failed, using a simple fallback:', err);
    }
  }

  const lastUser = [...recentHistory].reverse().find((m) => m.role === 'user');
  return lastUser ? `${lastUser.text} ${query}` : query;
}

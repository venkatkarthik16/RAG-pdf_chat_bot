export function calculateMRR(ranks) {
  if (!ranks || ranks.length === 0) return 0;
  const sum = ranks.reduce((acc, r) => acc + (r > 0 ? 1 / r : 0), 0);
  return Number((sum / ranks.length).toFixed(3));
}

export function calculateHitRate(hits) {
  if (!hits || hits.length === 0) return 0;
  const count = hits.filter(Boolean).length;
  return Number(((count / hits.length) * 100).toFixed(1));
}

export function calculateLatencyStats(latencies) {
  if (!latencies || latencies.length === 0) return { avg: 0, p95: 0 };
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  const avg = Math.round(sum / sorted.length);
  const p95Idx = Math.floor(sorted.length * 0.95);
  const p95 = sorted[Math.min(p95Idx, sorted.length - 1)];
  return { avg, p95 };
}

export function renderBarChart(items, { maxValue = null, height = 160, unit = 'ms', color = '#1F5F5B' } = {}) {
  if (!items || items.length === 0) {
    return `<div style="text-align: center; color: var(--text-tertiary); padding: 30px; font-size: 0.8rem;">No benchmark data available</div>`;
  }

  const max = maxValue || Math.max(...items.map(i => i.value), 1);
  const width = 100; // viewBox percent
  const barWidth = Math.min(24, Math.max(12, Math.floor(60 / items.length)));
  const gap = Math.floor((100 - (barWidth * items.length)) / (items.length + 1));

  const bars = items.map((item, idx) => {
    const x = gap + idx * (barWidth + gap);
    const barHeight = Math.max(4, Math.round((item.value / max) * 90));
    const y = 110 - barHeight;

    return `
      <g>
        <rect x="${x}%" y="${y}" width="${barWidth}%" height="${barHeight}" rx="3" fill="${color}" opacity="0.85">
          <title>${item.label}: ${item.value} ${unit}</title>
        </rect>
        <text x="${x + barWidth / 2}%" y="${y - 4}" text-anchor="middle" font-size="8" fill="var(--text-primary)" font-family="var(--font-mono)">
          ${item.value}${unit === '%' ? '%' : ''}
        </text>
        <text x="${x + barWidth / 2}%" y="125" text-anchor="middle" font-size="7.5" fill="var(--text-secondary)" font-family="var(--font-sans)">
          ${item.label.length > 14 ? item.label.slice(0, 12) + '..' : item.label}
        </text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 100 135" width="100%" height="${height}" style="overflow: visible;">
      <line x1="5%" y1="110" x2="95%" y2="110" stroke="var(--border-default)" stroke-width="0.8" />
      ${bars}
    </svg>
  `;
}

export function renderTrendLineChart(values, { height = 140, min = 0, max = 1 } = {}) {
  if (!values || values.length < 2) {
    return `<div style="text-align: center; color: var(--text-tertiary); padding: 30px; font-size: 0.8rem;">Need at least 2 questions to show score trends</div>`;
  }

  const w = 300;
  const h = 100;
  const padding = 15;

  const points = values.map((val, idx) => {
    const x = padding + (idx / (values.length - 1)) * (w - 2 * padding);
    const normalized = Math.min(1, Math.max(0, (val - min) / (max - min)));
    const y = h - padding - normalized * (h - 2 * padding);
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;

  return `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="${height}" style="overflow: visible;">
      <line x1="${padding}" y1="${h - padding}" x2="${w - padding}" y2="${h - padding}" stroke="var(--border-default)" stroke-width="1" />
      <path d="${pathD}" fill="none" stroke="var(--accent-primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      ${points.map(pt => `<circle cx="${pt.split(',')[0]}" cy="${pt.split(',')[1]}" r="3" fill="var(--accent-primary)" />`).join('')}
    </svg>
  `;
}

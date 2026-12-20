export function renderMetricCard(title, value, subtitle = '', badgeClass = 'badge-default') {
  return `
    <div class="metric-card">
      <div class="metric-card-title">${title}</div>
      <div class="metric-card-value">${value}</div>
      ${subtitle ? `<div class="metric-card-subtitle">${subtitle}</div>` : ''}
    </div>
  `;
}

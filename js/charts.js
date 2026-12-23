// Gráficas en SVG. Orden de colores validado para daltonismo entre vecinos.
export const COLORS = ['#7457e8', '#00a894', '#e0a100', '#0b8a4c', '#ee6fa0', '#3f8cf3', '#f07a35', '#b52f6b'];
export const REST = '#a9a5bd';

export const money = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('es-CO')}`;
export const compact = (n) => {
  const a = Math.abs(n);
  const s = n < 0 ? '-' : '';
  if (a >= 1e6) return `${s}$${(a / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e3) return `${s}$${Math.round(a / 1e3)} mil`;
  return money(n);
};

/** parts: [{ id, name, value, color }] */
export function donut(parts, center, label) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const R = 76;
  const C = 2 * Math.PI * R;
  const gap = parts.length > 1 ? 3 : 0;
  let at = 0;
  const arcs = parts.map((p) => {
    const len = (p.value / total) * C;
    const seg = `<circle class="arc" data-act="arc" data-id="${p.id}" cx="100" cy="100" r="${R}" stroke="${p.color}"
      stroke-dasharray="${Math.max(len - gap, 1)} ${C}" stroke-dashoffset="${-at}"><title>${p.name}: ${money(p.value)}</title></circle>`;
    at += len;
    return seg;
  }).join('');
  return `<div class="donut"><svg viewBox="0 0 200 200" role="img" aria-label="${label}">
    <circle class="track" cx="100" cy="100" r="${R}"/><g transform="rotate(-90 100 100)">${arcs}</g></svg>
    <div class="donut-mid">${center}</div></div>`;
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= v);
}

/** groups: [{ key, label, income, expense }] — un solo eje para las dos series */
export function bars(groups, selected) {
  const W = 340;
  const H = 168;
  const left = 46;
  const base = H - 22;
  const top = 8;
  const max = niceMax(Math.max(...groups.flatMap((g) => [g.income, g.expense])));
  const y = (v) => base - (v / max) * (base - top);
  const band = (W - left) / groups.length;
  const w = Math.min(14, (band - 6) / 2);
  const col = (x, v, cls) => {
    if (v <= 0) return '';
    const h = Math.max(base - y(v), 2);
    const r = Math.min(4, h, w / 2);
    return `<path class="${cls}" d="M${x} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`;
  };
  const grid = [0, 0.5, 1].map((t) => `<line class="grid" x1="${left}" x2="${W}" y1="${y(max * t)}" y2="${y(max * t)}"/>
    <text class="tick" x="${left - 6}" y="${y(max * t) + 3.5}" text-anchor="end">${t ? compact(max * t) : '0'}</text>`).join('');
  const cols = groups.map((g, i) => {
    const x = left + band * i;
    const mid = x + band / 2;
    return `<g class="bar${g.key === selected ? ' on' : ''}" data-act="bar" data-id="${g.key}" tabindex="0" role="button"
      aria-label="${g.label}: gastos ${money(g.expense)}, ingresos ${money(g.income)}">
      <rect class="hit" x="${x + 1}" y="0" width="${band - 2}" height="${H}" rx="8"/>
      ${col(mid - w - 1, g.income, 'inc')}${col(mid + 1, g.expense, 'exp')}
      <text class="tick" x="${mid}" y="${H - 6}" text-anchor="middle">${g.short}</text></g>`;
  }).join('');
  return `<svg class="bars" viewBox="0 0 ${W} ${H}" role="group" aria-label="Ingresos y gastos por mes">${grid}${cols}</svg>`;
}

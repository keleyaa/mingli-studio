import { ELEMENT_COLORS } from '../domain/naming-metadata.js';

function buildRadarGeometry(cx, cy, r, count) {
  const angles = Array.from({ length: count }, (_, i) => (Math.PI * 2 * i) / count - Math.PI / 2);
  const gridRings = [0.25, 0.5, 0.75, 1.0];
  const gridPolygons = gridRings.map(ratio => {
    const pts = angles.map(a =>
      `${(cx + r * ratio * Math.cos(a)).toFixed(1)},${(cy + r * ratio * Math.sin(a)).toFixed(1)}`
    ).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#e8e0d0" stroke-width="0.5"/>`;
  }).join('');
  const axisLines = angles.map(a => {
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d8d0c0" stroke-width="0.5"/>`;
  }).join('');
  return { angles, gridPolygons, axisLines };
}

export function renderElementRadar(energy) {
  const elements = ['木', '火', '土', '金', '水'];
  const values = elements.map(e => energy[e] || 0);
  const maxVal = Math.max(...values, 1);
  const cx = 88, cy = 88, r = 64;
  const { angles, gridPolygons, axisLines } = buildRadarGeometry(cx, cy, r, 5);

  const points = angles.map((a, i) => ({
    x: cx + r * (values[i] / maxVal) * Math.cos(a),
    y: cy + r * (values[i] / maxVal) * Math.sin(a)
  }));
  const polyPoints = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const labels = elements.map((el, i) => {
    const x = cx + (r + 20) * Math.cos(angles[i]), y = cy + (r + 20) * Math.sin(angles[i]);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="${ELEMENT_COLORS[el]}">${el}</text>`;
  }).join('');
  const dots = points.map((p, i) =>
    `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${ELEMENT_COLORS[elements[i]]}" stroke="white" stroke-width="1.5"/>`
  ).join('');

  return `
    <section class="radar-chart" aria-label="五行雷达图">
      <div class="bars-title"><h3>五行分布</h3></div>
      <svg viewBox="0 0 176 176" class="radar-svg">
        ${gridPolygons}
        ${axisLines}
        <polygon points="${polyPoints}" fill="${ELEMENT_COLORS['木']}22" stroke="${ELEMENT_COLORS['木']}" stroke-width="1.5"/>
        ${dots}
        ${labels}
      </svg>
      <div class="radar-legend">
        ${elements.map((el, i) => `<span style="color:${ELEMENT_COLORS[el]}">${el} ${values[i]}</span>`).join(' · ')}
      </div>
    </section>
  `;
}

export function renderCompareRadar(original, target) {
  if (!original?.breakdown || !target?.breakdown) return '';
  const dims = [
    { key: 'element', label: '五行' },
    { key: 'phonetic', label: '音律' },
    { key: 'strokes', label: '数理' },
    { key: 'meaning', label: '寓意' },
    { key: 'shape', label: '字形' },
  ];
  const origValues = dims.map(d => original.breakdown[d.key] || 50);
  const targValues = dims.map(d => target.breakdown[d.key] || 50);
  const cx = 88, cy = 88, r = 60;
  const { angles, gridPolygons, axisLines } = buildRadarGeometry(cx, cy, r, dims.length);

  const poly = (values, color, opacity) => {
    const pts = angles.map((a, i) => {
      const ratio = values[i] / 100;
      return `${(cx + r * ratio * Math.cos(a)).toFixed(1)},${(cy + r * ratio * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="1.5"/>`;
  };

  const labels = dims.map((d, i) => {
    const x = cx + (r + 18) * Math.cos(angles[i]), y = cy + (r + 18) * Math.sin(angles[i]);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" fill="#5a5145">${d.label}</text>`;
  }).join('');

  return `
    <section class="compare-radar" data-testid="compare-radar">
      <div class="compare-radar-title"><h4>六维对比</h4><span>原名 vs 推荐名</span></div>
      <div class="compare-radar-body">
        <svg viewBox="0 0 176 176" class="compare-radar-svg">
          ${gridPolygons}${axisLines}
          ${poly(origValues, '#c2410c', '0.15')}
          ${poly(targValues, '#2f855a', '0.2')}
          ${labels}
        </svg>
        <div class="compare-radar-legend">
          <span><i style="background:#c2410c"></i>原名</span>
          <span><i style="background:#2f855a"></i>推荐名</span>
        </div>
      </div>
    </section>
  `;
}

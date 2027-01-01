// Loaded only by screens that show a chart. Only the chart types this system uses are included.
import React, { useEffect, useRef } from 'react';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, Filler, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { useTheme } from '../lib/theme.js';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Filler, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip);

// Chart.js wrapper. `summary` is read by screen readers (charts need a text alternative).
// Colors in `data` are written as 'var(--chart)' and looked up in theme.css, so charts follow light and dark mode.
// `dotted` draws dotted grid lines. `mark` ({ index, text }) puts a small label above one point of a line chart.
const markPoint = (mark, fill, color, font) => ({
  id: 'markPoint',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea, width } = chart;
    const point = chart.getDatasetMeta(0).data[mark.index];
    if (!point) return;
    ctx.save();
    ctx.font = `700 ${font.size}px ${font.family}`;
    const w = ctx.measureText(mark.text).width + 20;
    const h = 26;
    const left = Math.min(Math.max(point.x - w / 2, chartArea.left), width - w);
    const top = point.y - h - 15;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 6);
    ctx.moveTo(point.x - 6, top + h - 1); ctx.lineTo(point.x + 6, top + h - 1); ctx.lineTo(point.x, top + h + 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(mark.text, left + w / 2, top + h / 2 + 1);
    ctx.restore();
  },
});
export default function ChartCanvas({ type, data, options, height, summary, dotted, mark }) {
  const ref = useRef(null);
  const theme = useTheme();
  const key = JSON.stringify([theme, type, data, options, dotted, mark]);
  useEffect(() => {
    const css = getComputedStyle(ref.current);
    const token = (name) => css.getPropertyValue(name).trim();
    const colored = JSON.parse(JSON.stringify(data).replace(/var\((--[\w-]+)\)/g, (_, name) => token(name)));
    const font = { family: token('--font'), size: 13, weight: 600 };
    const axis = { border: { display: false, dash: dotted ? [2, 4] : [] }, grid: { color: token(dotted ? '--control-line' : '--chart-grid'), drawTicks: !dotted }, ticks: { font, padding: dotted ? 9 : 3, color: token('--muted'), precision: 0 } };
    const base = type === 'doughnut' ? {} : { scales: { x: { ...axis, grid: { display: false } }, y: { ...axis, beginAtZero: true } } };
    const scales = base.scales && { scales: Object.fromEntries(Object.entries(base.scales).map(([k, v]) => [k, { ...v, ...options?.scales?.[k] }])) };
    const tooltip = { backgroundColor: token('--text'), titleColor: token('--card'), bodyColor: token('--card'), titleFont: font, bodyFont: font, padding: 10, cornerRadius: 8, displayColors: false };
    const chart = new Chart(ref.current, { type, data: colored, plugins: mark ? [markPoint(mark, token('--primary'), token('--on-primary'), font)] : [], options: { responsive: true, maintainAspectRatio: false, ...(mark && { layout: { padding: { top: 42 } } }), interaction: { mode: 'index', intersect: false }, ...options, ...scales,
      plugins: { ...options?.plugins, tooltip: { ...tooltip, ...options?.plugins?.tooltip }, legend: { display: false, labels: { font, color: token('--muted'), usePointStyle: true, padding: 14 }, ...options?.plugins?.legend } } } });
    return () => chart.destroy();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={{ height, position: 'relative' }}><canvas ref={ref} role="img" aria-label={summary} /></div>;
}

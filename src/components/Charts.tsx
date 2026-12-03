import { useState } from 'react';
import './charts.css';

/* Escala secuencial de un solo tono (azul tinta), de claro a oscuro, para celdas de dominio. */
const SEQ = ['#eef3fb', '#d3def4', '#a9bde8', '#7c97d6', '#4d6ec0', '#2c4da3', '#1d3a8a'];
export function seqColor(v: number) {
  const i = Math.max(0, Math.min(SEQ.length - 1, Math.floor(v * SEQ.length)));
  return { bg: SEQ[i], fg: i >= 4 ? '#ffffff' : '#17203a' };
}

interface BarDatum {
  label: string;
  value: number;
}

/** Barras horizontales, una serie, con umbral de dominio. */
export function MasteryBars({
  data,
  threshold,
  format,
}: {
  data: BarDatum[];
  threshold: number;
  format: (v: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="hbars" role="list">
      {data.map((d, i) => (
        <div
          key={d.label}
          role="listitem"
          className={`hbar-row${hover === i ? ' is-hover' : ''}`}
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(null)}
        >
          <span className="hbar-label">{d.label}</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${Math.max(d.value * 100, 1)}%` }} />
            <span className="hbar-threshold" style={{ left: `${threshold * 100}%` }} aria-hidden="true" />
          </span>
          <span className="hbar-value">{format(d.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Línea de una serie con cruz y tooltip al pasar el cursor o tocar. */
export function LineChart({
  values,
  labels,
  format,
  height = 200,
  domainMax,
}: {
  values: number[];
  labels: string[];
  format: (v: number) => string;
  height?: number;
  domainMax?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const pad = { l: 36, r: 14, t: 14, b: 28 };
  const max = domainMax ?? Math.max(...values, 1) * 1.15;
  const nice = domainMax ?? Math.ceil(max / 10) * 10;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(values.length - 1, 1);
  const y = (v: number) => H - pad.b - (v / nice) * (H - pad.t - pad.b);
  const ticks = [0, nice / 2, nice];
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (values.length - 1));
    setHover(Math.max(0, Math.min(values.length - 1, i)));
  };

  return (
    <div className="linechart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={values.map((v, i) => `${labels[i]}: ${format(v)}`).join(', ')}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="axis-text">
              {format(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={l} x={x(i)} y={H - 8} textAnchor="middle" className="axis-text">
            {l}
          </text>
        ))}
        <path d={path} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4.5} fill="var(--ink)" stroke="var(--white)" strokeWidth={2} />
        {hover !== null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--muted)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(values[hover])} r={5} fill="var(--ink)" stroke="var(--white)" strokeWidth={2} />
          </g>
        )}
        <text x={x(values.length - 1) - 8} y={y(values[values.length - 1]) - 10} textAnchor="end" className="direct-label">
          {format(values[values.length - 1])}
        </text>
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%` }} role="status">
          <strong>{labels[hover]}</strong> {format(values[hover])}
        </div>
      )}
    </div>
  );
}

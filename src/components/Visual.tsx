import type { ShapeKind, Visual as V } from '../engine/types';
import './visual.css';

const INK = 'var(--ink)';
const FILL = 'var(--pencil)';

function Dots({ count }: { count: number }) {
  // Agrupados en filas de 5, como en un marco de diez: facilita contar sin enumerar uno a uno
  const perRow = 5;
  const rows = Math.ceil(count / perRow);
  const cell = 34;
  const w = perRow * cell;
  // Cada dos filas (una decena) se deja un espacio extra
  const gapAfter = (r: number) => Math.floor(r / 2) * 12;
  const h = rows * cell + gapAfter(rows - 1);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const r = Math.floor(i / perRow);
        const c = i % perRow;
        return <circle key={i} cx={c * cell + cell / 2} cy={r * cell + cell / 2 + gapAfter(r)} r={12} fill={i % 10 < 5 ? INK : 'var(--margin)'} />;
      })}
    </svg>
  );
}

function shapePath(shape: ShapeKind): JSX.Element {
  const common = { fill: FILL, stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const };
  const poly = (n: number, rot = -Math.PI / 2) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n;
      return `${60 + 46 * Math.cos(a)},${60 + 46 * Math.sin(a)}`;
    }).join(' ');
  switch (shape) {
    case 'circle':
      return <circle cx={60} cy={60} r={46} {...common} />;
    case 'square':
      return <rect x={18} y={18} width={84} height={84} {...common} />;
    case 'rectangle':
      return <rect x={6} y={30} width={108} height={60} {...common} />;
    case 'triangle':
      return <polygon points="60,12 110,104 10,104" {...common} />;
    case 'pentagon':
      return <polygon points={poly(5)} {...common} />;
    case 'hexagon':
      return <polygon points={poly(6, 0)} {...common} />;
  }
}

function Blocks({ tens, ones }: { tens: number; ones: number }) {
  // Bloques base diez: barras de 10 y cubos sueltos
  const u = 12;
  const w = tens * (u + 8) + (ones ? 16 + Math.ceil(ones / 5) * (u + 4) : 0);
  const h = u * 10 + 4;
  return (
    <svg viewBox={`0 0 ${Math.max(w, 40)} ${h}`} width={Math.max(w, 40)} height={h} aria-hidden="true">
      {Array.from({ length: tens }, (_, t) => (
        <g key={t} transform={`translate(${t * (u + 8) + 2},2)`}>
          {Array.from({ length: 10 }, (_, k) => (
            <rect key={k} x={0} y={k * u} width={u} height={u} fill={FILL} stroke={INK} strokeWidth={1.5} />
          ))}
        </g>
      ))}
      {Array.from({ length: ones }, (_, k) => (
        <rect
          key={k}
          x={tens * (u + 8) + 16 + Math.floor(k / 5) * (u + 4)}
          y={2 + (k % 5) * (u + 4) + 40}
          width={u}
          height={u}
          fill="var(--white)"
          stroke={INK}
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}

function Fraction({ parts, shaded, style }: { parts: number; shaded: number; style: 'bar' | 'circle' }) {
  if (style === 'bar') {
    const w = 260;
    const seg = w / parts;
    return (
      <svg viewBox={`0 0 ${w + 4} 64`} width={w + 4} height={64} aria-hidden="true">
        {Array.from({ length: parts }, (_, i) => (
          <rect key={i} x={2 + i * seg} y={2} width={seg} height={60} fill={i < shaded ? FILL : 'var(--white)'} stroke={INK} strokeWidth={3} />
        ))}
      </svg>
    );
  }
  const r = 56;
  const c = 60;
  const slices = Array.from({ length: parts }, (_, i) => {
    const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / parts;
    const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / parts;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = `M${c},${c} L${c + r * Math.cos(a0)},${c + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${c + r * Math.cos(a1)},${c + r * Math.sin(a1)} Z`;
    return <path key={i} d={d} fill={i < shaded ? FILL : 'var(--white)'} stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
  });
  return (
    <svg viewBox="0 0 120 120" width={140} height={140} aria-hidden="true">
      {slices}
    </svg>
  );
}

function Rect({ w, h, mode }: { w: number; h: number; mode: 'perimeter' | 'area' }) {
  const u = Math.min(28, Math.floor(260 / Math.max(w, h)));
  const W = w * u;
  const H = h * u;
  return (
    <svg viewBox={`-4 -4 ${W + 8} ${H + 8}`} width={W + 8} height={H + 8} aria-hidden="true">
      {Array.from({ length: w * h }, (_, i) => (
        <rect
          key={i}
          x={(i % w) * u}
          y={Math.floor(i / w) * u}
          width={u}
          height={u}
          fill={mode === 'area' ? 'var(--pencil-soft)' : 'var(--white)'}
          stroke="var(--line)"
          strokeWidth={1}
        />
      ))}
      <rect x={0} y={0} width={W} height={H} fill="none" stroke={mode === 'perimeter' ? 'var(--margin)' : INK} strokeWidth={4} />
    </svg>
  );
}

function Groups({ groups, size }: { groups: number; size: number }) {
  // Multiplicación como grupos iguales
  const dot = 9;
  const perRow = Math.min(size, 5);
  const gw = perRow * (dot * 2 + 3) + 10;
  const gh = Math.ceil(size / 5) * (dot * 2 + 3) + 10;
  const cols = Math.min(groups, 5);
  const rows = Math.ceil(groups / cols);
  return (
    <svg viewBox={`0 0 ${cols * (gw + 8)} ${rows * (gh + 8)}`} width={Math.min(cols * (gw + 8), 340)} aria-hidden="true">
      {Array.from({ length: groups }, (_, g) => (
        <g key={g} transform={`translate(${(g % cols) * (gw + 8)},${Math.floor(g / cols) * (gh + 8)})`}>
          <rect x={1} y={1} width={gw - 2} height={gh - 2} rx={10} fill="var(--white)" stroke={INK} strokeWidth={2} />
          {Array.from({ length: size }, (_, k) => (
            <circle key={k} cx={5 + dot + 1 + (k % 5) * (dot * 2 + 3)} cy={5 + dot + 1 + Math.floor(k / 5) * (dot * 2 + 3)} r={dot} fill={INK} />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function Visual({ visual }: { visual: V }) {
  switch (visual.kind) {
    case 'dots':
      return <Dots count={visual.count} />;
    case 'shape':
      return (
        <svg viewBox="0 0 120 120" width={140} height={140} aria-hidden="true">
          {shapePath(visual.shape)}
        </svg>
      );
    case 'blocks':
      return <Blocks tens={visual.tens} ones={visual.ones} />;
    case 'sequence':
      return (
        <ol className="sequence" aria-hidden="true">
          {visual.terms.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
          <li className="sequence-blank">?</li>
        </ol>
      );
    case 'fraction':
      return <Fraction {...visual} />;
    case 'rect':
      return <Rect {...visual} />;
    case 'groups':
      return <Groups {...visual} />;
  }
}

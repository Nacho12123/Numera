import { int, pick, shuffle, type Rng } from './random';
import type { Level, Question, ShapeKind, SkillId, Visual } from './types';

type Draft = Omit<Question, 'id' | 'skill' | 'level' | 'choiceKind'> & { choiceKind?: Question['choiceKind'] };

/** Valor según el nivel de dificultad (1–5). */
const byLevel = <T>(level: Level, values: [T, T, T, T, T]) => values[level - 1];

/** Alternativas numéricas: la respuesta + distractores cercanos, plausibles y no negativos. */
function numericChoices(rng: Rng, answer: number, spread = 3, extra: number[] = []): string[] {
  const set = new Set<number>([answer]);
  for (const e of extra) if (e >= 0 && e !== answer && set.size < 4) set.add(e);
  let guard = 0;
  while (set.size < 4 && guard++ < 100) {
    const delta = int(rng, 1, Math.max(spread, 2)) * (rng() < 0.5 ? -1 : 1);
    const v = answer + delta;
    if (v >= 0) set.add(v);
  }
  let filler = answer + 1;
  while (set.size < 4) set.add(filler++);
  return shuffle(rng, [...set].map(String));
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

const generators: Record<SkillId, (rng: Rng, level: Level) => Draft> = {
  count(rng, level) {
    const n = int(rng, byLevel(level, [1, 4, 7, 11, 14]), byLevel(level, [5, 8, 12, 16, 20]));
    return {
      prompt: { key: 'q.count' },
      visual: { kind: 'dots', count: n },
      answer: String(n),
      choices: numericChoices(rng, n, 2),
    };
  },

  add20(rng, level) {
    const max = byLevel(level, [5, 10, 12, 16, 20]);
    const a = int(rng, 1, max - 1);
    const b = int(rng, 1, max - a);
    return {
      prompt: { key: 'q.add' },
      expression: `${a} + ${b}`,
      visual: level <= 2 ? { kind: 'dots', count: a + b } : undefined,
      answer: String(a + b),
      choices: numericChoices(rng, a + b, 2),
    };
  },

  sub20(rng, level) {
    const max = byLevel(level, [5, 10, 12, 16, 20]);
    const a = int(rng, 2, max);
    const b = int(rng, 1, a - 1);
    return {
      prompt: { key: 'q.sub' },
      expression: `${a} − ${b}`,
      answer: String(a - b),
      // Error típico: sumar en vez de restar
      choices: numericChoices(rng, a - b, 2, [a + b]),
    };
  },

  compare(rng, level) {
    const max = byLevel(level, [10, 20, 50, 100, 100]);
    const a = int(rng, 0, max);
    // En niveles altos los números son más parecidos (más difícil decidir)
    const near = level >= 4 ? int(rng, -3, 3) : int(rng, -max, max);
    const b = rng() < 0.15 ? a : Math.min(max, Math.max(0, a + near));
    const sign = a > b ? '>' : a < b ? '<' : '=';
    return {
      prompt: { key: 'q.compare', params: { a, b } },
      expression: `${a}  ?  ${b}`,
      answer: sign,
      choices: ['<', '=', '>'],
    };
  },

  shapes(rng, level) {
    const pool: ShapeKind[] = byLevel(level, [
      ['circle', 'square', 'triangle'],
      ['circle', 'square', 'triangle', 'rectangle'],
      ['circle', 'square', 'triangle', 'rectangle', 'pentagon'],
      ['square', 'triangle', 'rectangle', 'pentagon', 'hexagon'],
      ['square', 'rectangle', 'pentagon', 'hexagon'],
    ]);
    const shape = pick(rng, pool);
    const all: ShapeKind[] = ['circle', 'square', 'triangle', 'rectangle', 'pentagon', 'hexagon'];
    const others = shuffle(
      rng,
      all.filter((s) => s !== shape),
    ).slice(0, 3);
    return {
      prompt: { key: 'q.shapes' },
      visual: { kind: 'shape', shape },
      answer: shape,
      choices: shuffle(rng, [shape, ...others]),
      choiceKind: 'shape',
    };
  },

  placeValue(rng, level) {
    const n = int(rng, byLevel(level, [10, 20, 30, 40, 100]), byLevel(level, [29, 59, 99, 99, 999]));
    const askTens = rng() < 0.5;
    const tens = Math.floor((n % 100) / 10);
    const ones = n % 10;
    const answer = askTens ? tens : ones;
    return {
      prompt: { key: askTens ? 'q.tens' : 'q.ones', params: { n } },
      visual: n < 100 ? { kind: 'blocks', tens, ones } : undefined,
      expression: String(n),
      answer: String(answer),
      // El error típico es confundir decenas con unidades
      choices: numericChoices(rng, answer, 2, [askTens ? ones : tens]),
    };
  },

  add100(rng, level) {
    let a: number, b: number;
    if (level <= 2) {
      // Sin reserva: unidades y decenas suman menos de 10
      const ta = int(rng, 1, 6), oa = int(rng, 0, 8);
      const tb = int(rng, level === 1 ? 0 : 1, 8 - ta), ob = int(rng, 1, 9 - oa);
      a = 10 * ta + oa;
      b = 10 * tb + ob;
    } else {
      a = int(rng, 15, 79);
      b = int(rng, byLevel(level, [1, 1, 5, 15, 20]), 99 - a);
    }
    const sum = a + b;
    return {
      prompt: { key: 'q.add' },
      expression: `${a} + ${b}`,
      answer: String(sum),
      // Distractor típico: olvidar la reserva (−10)
      choices: numericChoices(rng, sum, 4, [sum - 10, sum + 10]),
    };
  },

  sub100(rng, level) {
    let a: number, b: number;
    if (level <= 2) {
      // Sin canje: cada cifra de b es menor o igual que la de a
      const ta = int(rng, 2, 9), oa = int(rng, 1, 9);
      const tb = int(rng, level === 1 ? 0 : 1, ta - 1), ob = int(rng, 0, oa);
      a = 10 * ta + oa;
      b = 10 * tb + ob;
    } else {
      a = int(rng, 30, 99);
      b = int(rng, byLevel(level, [1, 1, 6, 12, 20]), a - 5);
    }
    if (b >= a) b = a - 1;
    if (b < 1) b = 1;
    const diff = a - b;
    return {
      prompt: { key: 'q.sub' },
      expression: `${a} − ${b}`,
      answer: String(diff),
      choices: numericChoices(rng, diff, 4, [diff + 10, diff - 10]),
    };
  },

  patterns(rng, level) {
    const step = pick(rng, byLevel(level, [[1, 2], [2, 5, 10], [2, 3, 5, 10], [3, 4, 5], [4, 6, 7, 9]]));
    const descending = level >= 3 && rng() < 0.4;
    const len = 4;
    const start = descending ? int(rng, step * (len + 1), step * (len + 1) + 40) : int(rng, 0, 30);
    const terms = Array.from({ length: len }, (_, i) => start + (descending ? -1 : 1) * step * i);
    const next = start + (descending ? -1 : 1) * step * len;
    return {
      prompt: { key: 'q.patterns' },
      visual: { kind: 'sequence', terms },
      answer: String(next),
      choices: numericChoices(rng, next, step, [next + (descending ? -1 : 1) * step, next - (descending ? -1 : 1)]),
    };
  },

  times(rng, level) {
    const table = pick(rng, byLevel(level, [[2, 5, 10], [2, 3, 4, 5, 10], [3, 4, 6], [6, 7, 8], [7, 8, 9]]));
    const b = int(rng, 1, 10);
    const answer = table * b;
    return {
      prompt: { key: 'q.times' },
      expression: `${table} × ${b}`,
      visual: level === 1 ? { kind: 'groups', groups: b, size: table } : undefined,
      answer: String(answer),
      // Distractores: tabla vecina y factor vecino
      choices: numericChoices(rng, answer, table, [table * (b + 1), table * (b - 1), table + b]),
    };
  },

  division(rng, level) {
    const divisor = pick(rng, byLevel(level, [[2, 5, 10], [2, 3, 4, 5], [3, 4, 6], [6, 7, 8], [7, 8, 9]]));
    const q = int(rng, 1, 10);
    const dividend = divisor * q;
    return {
      prompt: { key: 'q.division' },
      expression: `${dividend} ÷ ${divisor}`,
      answer: String(q),
      choices: numericChoices(rng, q, 2),
    };
  },

  fractions(rng, level) {
    const parts = pick(rng, byLevel(level, [[2], [2, 3, 4], [3, 4, 5], [4, 5, 6, 8], [5, 6, 8, 10]]));
    const shaded = int(rng, 1, parts - 1 || 1);
    const style = rng() < 0.5 ? 'bar' : 'circle';
    const answer = `${shaded}/${parts}`;
    const distractors = new Set<string>([answer, `${parts - shaded}/${parts}`, `${shaded}/${parts + 1}`, `${parts}/${shaded}`]);
    let k = 1;
    while (distractors.size < 4) distractors.add(`${shaded}/${parts + 1 + k++}`);
    return {
      prompt: { key: 'q.fractions' },
      visual: { kind: 'fraction', parts, shaded, style },
      answer,
      choices: shuffle(rng, [...distractors].slice(0, 4)),
    };
  },

  perimeter(rng, level) {
    const w = int(rng, 2, byLevel(level, [4, 5, 6, 8, 10]));
    const h = int(rng, 1, byLevel(level, [3, 4, 5, 6, 8]));
    const answer = 2 * (w + h);
    return {
      prompt: { key: 'q.perimeter' },
      visual: { kind: 'rect', w, h, mode: 'perimeter' },
      answer: String(answer),
      // Error típico: sumar solo dos lados o calcular el área
      choices: numericChoices(rng, answer, 3, [w + h, w * h]),
    };
  },

  mult2x1(rng, level) {
    const a = int(rng, byLevel(level, [11, 12, 13, 21, 101]), byLevel(level, [19, 25, 49, 99, 299]));
    const b = int(rng, 2, byLevel(level, [3, 5, 6, 9, 9]));
    const answer = a * b;
    return {
      prompt: { key: 'q.times' },
      expression: `${a} × ${b}`,
      answer: String(answer),
      choices: numericChoices(rng, answer, 10, [answer + 10, answer - 10, a + b]),
    };
  },

  remainder(rng, level) {
    const divisor = int(rng, 2, byLevel(level, [3, 4, 5, 7, 9]));
    const q = int(rng, 2, byLevel(level, [5, 7, 9, 12, 15]));
    const r = int(rng, 1, divisor - 1);
    const dividend = divisor * q + r;
    return {
      prompt: { key: 'q.remainder', params: { a: dividend, b: divisor } },
      expression: `${dividend} ÷ ${divisor}`,
      answer: String(r),
      choices: numericChoices(rng, r, 2, [q, 0]),
    };
  },

  equivalent(rng, level) {
    let den = pick(rng, byLevel(level, [[2], [2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6]]));
    let num = int(rng, 1, den - 1);
    const g = gcd(num, den);
    num /= g;
    den /= g;
    const k = int(rng, 2, byLevel(level, [2, 3, 3, 4, 5]));
    const answer = `${num * k}/${den * k}`;
    const set = new Set<string>([answer, `${num + k}/${den + k}`, `${num * k}/${den + k}`, `${num}/${den * k}`]);
    let m = 1;
    while (set.size < 4) set.add(`${num * k + m++}/${den * k}`);
    return {
      prompt: { key: 'q.equivalent', params: { f: `${num}/${den}` } },
      expression: `${num}/${den}`,
      answer,
      choices: shuffle(rng, [...set].slice(0, 4)),
    };
  },

  area(rng, level) {
    const w = int(rng, 2, byLevel(level, [4, 5, 7, 9, 12]));
    const h = int(rng, 2, byLevel(level, [3, 4, 5, 7, 9]));
    const answer = w * h;
    return {
      prompt: { key: 'q.area' },
      visual: { kind: 'rect', w, h, mode: 'area' } satisfies Visual,
      answer: String(answer),
      // Error típico: calcular el perímetro
      choices: numericChoices(rng, answer, 3, [2 * (w + h), w + h]),
    };
  },
};

let counter = 0;

export function generateQuestion(skill: SkillId, level: Level, rng: Rng = Math.random): Question {
  const draft = generators[skill](rng, level);
  return {
    choiceKind: 'text',
    ...draft,
    id: `${skill}-${level}-${Date.now().toString(36)}-${counter++}`,
    skill,
    level,
  };
}

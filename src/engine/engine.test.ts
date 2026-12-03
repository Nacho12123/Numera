import { describe, expect, it } from 'vitest';
import { chooseLevel, chooseSkill, emptyRating, mastery, probability, updateRating } from './adaptive';
import { generateQuestion } from './generators';
import { seeded } from './random';
import { SKILLS } from './skills';
import type { Level } from './types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];

describe('generadores', () => {
  it('cada habilidad y nivel produce una pregunta válida', () => {
    const rng = seeded(42);
    for (const { id } of SKILLS) {
      for (const level of LEVELS) {
        for (let i = 0; i < 300; i++) {
          const q = generateQuestion(id, level, rng);
          expect(q.choices, `${id} nivel ${level}`).toContain(q.answer);
          expect(new Set(q.choices).size, `${id} alternativas repetidas`).toBe(q.choices.length);
          expect(q.choices.length).toBeGreaterThanOrEqual(3);
          for (const c of q.choices) expect(c.startsWith('-'), `${id}: negativo ${c}`).toBe(false);
        }
      }
    }
  });

  it('las respuestas son matemáticamente correctas', () => {
    const rng = seeded(7);
    for (let i = 0; i < 500; i++) {
      for (const skill of ['add20', 'add100', 'sub20', 'sub100', 'times', 'mult2x1', 'division'] as const) {
        const q = generateQuestion(skill, LEVELS[i % 5], rng);
        const expr = q.expression!.replace('×', '*').replace('÷', '/').replace('−', '-');
        expect(String(Function(`return ${expr}`)())).toBe(q.answer);
      }
    }
  });
});

describe('motor adaptativo', () => {
  it('los aciertos suben la habilidad y los errores la bajan', () => {
    const start = emptyRating();
    expect(updateRating(start, 3, true).theta).toBeGreaterThan(start.theta);
    expect(updateRating(start, 3, false).theta).toBeLessThan(start.theta);
  });

  it('sube de nivel con una racha de aciertos y baja con errores', () => {
    let r = emptyRating();
    const first = chooseLevel(r);
    for (let i = 0; i < 15; i++) r = updateRating(r, chooseLevel(r), true);
    expect(chooseLevel(r)).toBeGreaterThan(first);
    expect(mastery(r)).toBeGreaterThan(0.8);
    for (let i = 0; i < 15; i++) r = updateRating(r, chooseLevel(r), false);
    expect(chooseLevel(r)).toBeLessThanOrEqual(2);
  });

  it('el nivel elegido apunta a ~70 % de probabilidad de acierto', () => {
    const r = { ...emptyRating(), theta: 0.5 };
    const p = probability(r.theta, chooseLevel(r));
    expect(p).toBeGreaterThan(0.55);
    expect(p).toBeLessThan(0.85);
  });

  it('prioriza la habilidad menos dominada y no repite la anterior', () => {
    const rng = seeded(1);
    const ratings = { add20: { theta: 3, attempts: 30, correct: 29 }, sub20: { theta: -2, attempts: 30, correct: 5 } };
    const counts = { add20: 0, sub20: 0, count: 0 };
    for (let i = 0; i < 2000; i++) counts[chooseSkill(['add20', 'sub20', 'count'], ratings, 'count', rng) as 'add20']++;
    expect(counts.count).toBe(0);
    expect(counts.sub20).toBeGreaterThan(counts.add20 * 3);
  });
});

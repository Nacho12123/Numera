import type { Level, Progress, SkillId, SkillRating } from './types';
import type { Rng } from './random';

/**
 * Motor adaptativo basado en un modelo de Rasch (teoría de respuesta al ítem)
 * con actualización tipo Elo:
 *
 *   P(correcto) = 1 / (1 + e^-(θ - b))
 *
 *   θ = habilidad estimada del estudiante en una habilidad
 *   b = dificultad del nivel (1 a 5)
 *
 * Después de cada respuesta θ se mueve hacia arriba o hacia abajo según lo
 * sorprendente que fue el resultado. El siguiente ejercicio se elige en el nivel
 * cuya probabilidad de acierto queda más cerca del 70 %: desafiante pero alcanzable.
 */

export const LEVEL_DIFFICULTY: Record<Level, number> = { 1: -1.6, 2: -0.8, 3: 0, 4: 0.8, 5: 1.6 };
export const TARGET_SUCCESS = 0.7;
/** Una habilidad se considera dominada cuando la probabilidad de acertar el nivel 4 supera este umbral. */
export const MASTERY_THRESHOLD = 0.8;

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export const emptyRating = (): SkillRating => ({ theta: -0.8, attempts: 0, correct: 0 });

export const probability = (theta: number, level: Level) => sigmoid(theta - LEVEL_DIFFICULTY[level]);

/** Dominio de 0 a 1: probabilidad estimada de resolver un ejercicio de nivel 4. */
export const mastery = (rating: SkillRating | undefined) => (rating ? probability(rating.theta, 4) : 0);

/** El factor de aprendizaje baja con la práctica: las primeras respuestas mueven más la estimación. */
export const learningRate = (attempts: number) => Math.max(0.35, 1.1 / Math.sqrt(1 + attempts / 5));

export function updateRating(rating: SkillRating, level: Level, correct: boolean, seconds?: number): SkillRating {
  const expected = probability(rating.theta, level);
  let k = learningRate(rating.attempts);
  // Una respuesta correcta y rápida es más evidencia de dominio; una lenta, algo menos
  if (correct && seconds !== undefined) k *= seconds < 6 ? 1.15 : seconds > 25 ? 0.85 : 1;
  const theta = Math.max(-4, Math.min(4, rating.theta + k * ((correct ? 1 : 0) - expected)));
  return {
    theta,
    attempts: rating.attempts + 1,
    correct: rating.correct + (correct ? 1 : 0),
    lastPracticed: new Date().toISOString(),
  };
}

/** Nivel cuya probabilidad de acierto queda más cerca del objetivo. */
export function chooseLevel(rating: SkillRating | undefined): Level {
  const theta = (rating ?? emptyRating()).theta;
  let best: Level = 1;
  let bestGap = Infinity;
  for (const level of [1, 2, 3, 4, 5] as Level[]) {
    const gap = Math.abs(probability(theta, level) - TARGET_SUCCESS);
    if (gap < bestGap) {
      best = level;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Elige la próxima habilidad dentro de un conjunto: da más peso a las habilidades
 * menos dominadas y evita repetir la misma dos veces seguidas (práctica intercalada).
 */
export function chooseSkill(
  skills: SkillId[],
  ratings: Progress['ratings'],
  previous: SkillId | undefined,
  rng: Rng = Math.random,
): SkillId {
  const pool = skills.length > 1 ? skills.filter((s) => s !== previous) : skills;
  const weights = pool.map((s) => 1 - mastery(ratings[s]) + 0.15);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Puntos por respuesta correcta: más por nivel y por racha. */
export const pointsFor = (level: Level, streak: number) => 10 + 5 * (level - 1) + 2 * Math.min(streak, 10);

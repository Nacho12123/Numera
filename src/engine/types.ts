export type Grade = 1 | 2 | 3 | 4;
export type Level = 1 | 2 | 3 | 4 | 5;

export type Strand = 'numbers' | 'patterns' | 'geometry' | 'measurement';

export type SkillId =
  | 'count'
  | 'add20'
  | 'sub20'
  | 'compare'
  | 'shapes'
  | 'placeValue'
  | 'add100'
  | 'sub100'
  | 'patterns'
  | 'times'
  | 'division'
  | 'fractions'
  | 'perimeter'
  | 'mult2x1'
  | 'remainder'
  | 'equivalent'
  | 'area';

export type ShapeKind = 'circle' | 'square' | 'triangle' | 'rectangle' | 'pentagon' | 'hexagon';

export type Visual =
  | { kind: 'dots'; count: number }
  | { kind: 'shape'; shape: ShapeKind }
  | { kind: 'blocks'; tens: number; ones: number }
  | { kind: 'sequence'; terms: number[] }
  | { kind: 'fraction'; parts: number; shaded: number; style: 'bar' | 'circle' }
  | { kind: 'rect'; w: number; h: number; mode: 'perimeter' | 'area' }
  | { kind: 'groups'; groups: number; size: number };

export interface Prompt {
  key: string;
  params?: Record<string, string | number>;
}

export interface Question {
  id: string;
  skill: SkillId;
  level: Level;
  prompt: Prompt;
  /** Expresión grande que se muestra sobre las alternativas, p. ej. "7 + 5" */
  expression?: string;
  visual?: Visual;
  answer: string;
  choices: string[];
  /** Cómo mostrar las alternativas: texto tal cual o nombre traducido de una figura */
  choiceKind: 'text' | 'shape';
}

export interface SkillRating {
  theta: number;
  attempts: number;
  correct: number;
  lastPracticed?: string;
}

export interface SessionRecord {
  date: string;
  grade: Grade;
  correct: number;
  total: number;
  points: number;
  seconds: number;
  skills: SkillId[];
}

export interface Progress {
  version: 1;
  name: string;
  ratings: Partial<Record<SkillId, SkillRating>>;
  sessions: SessionRecord[];
  medals: string[];
  points: number;
  bestStreak: number;
}

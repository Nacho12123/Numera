import type { Grade, SkillId, Strand } from './types';

export interface SkillInfo {
  id: SkillId;
  grade: Grade;
  strand: Strand;
}

/**
 * Habilidades por nivel, organizadas según los ejes de las Bases Curriculares
 * de Matemática de 1° a 4° básico (Números y operaciones, Patrones y álgebra,
 * Geometría, Medición).
 */
export const SKILLS: SkillInfo[] = [
  { id: 'count', grade: 1, strand: 'numbers' },
  { id: 'add20', grade: 1, strand: 'numbers' },
  { id: 'sub20', grade: 1, strand: 'numbers' },
  { id: 'compare', grade: 1, strand: 'numbers' },
  { id: 'shapes', grade: 1, strand: 'geometry' },

  { id: 'placeValue', grade: 2, strand: 'numbers' },
  { id: 'add100', grade: 2, strand: 'numbers' },
  { id: 'sub100', grade: 2, strand: 'numbers' },
  { id: 'patterns', grade: 2, strand: 'patterns' },

  { id: 'times', grade: 3, strand: 'numbers' },
  { id: 'division', grade: 3, strand: 'numbers' },
  { id: 'fractions', grade: 3, strand: 'numbers' },
  { id: 'perimeter', grade: 3, strand: 'measurement' },

  { id: 'mult2x1', grade: 4, strand: 'numbers' },
  { id: 'remainder', grade: 4, strand: 'numbers' },
  { id: 'equivalent', grade: 4, strand: 'numbers' },
  { id: 'area', grade: 4, strand: 'measurement' },
];

export const GRADES: Grade[] = [1, 2, 3, 4];

export const skillsForGrade = (grade: Grade) => SKILLS.filter((s) => s.grade === grade);

export const skillInfo = (id: SkillId) => SKILLS.find((s) => s.id === id)!;

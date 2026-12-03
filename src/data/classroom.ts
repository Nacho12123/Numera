import { mastery, MASTERY_THRESHOLD } from '../engine/adaptive';
import { int, seeded } from '../engine/random';
import type { Progress, SkillId } from '../engine/types';

/** Habilidades que trabaja el curso de demostración (3° básico, con repaso de 2°). */
export const CLASS_SKILLS: SkillId[] = ['placeValue', 'add100', 'sub100', 'patterns', 'times', 'division', 'fractions', 'perimeter'];

export interface StudentRow {
  id: string;
  name: string;
  isYou?: boolean;
  mastery: Partial<Record<SkillId, number>>;
  average: number;
  sessions: number;
  accuracy: number;
  minutesThisWeek: number;
  lastDaysAgo: number | null;
  weekly: number[];
}

// Nombres ficticios para la demo
const NAMES = [
  'Agustina R.', 'Benjamín S.', 'Catalina M.', 'Diego P.', 'Emilia C.', 'Felipe A.', 'Florencia V.', 'Gaspar T.',
  'Isidora L.', 'Joaquín F.', 'Josefa N.', 'Lucas O.', 'Martina G.', 'Matías B.', 'Maite H.', 'Tomás R.',
  'Antonia D.', 'Vicente Q.', 'Sofía E.', 'Maximiliano U.', 'Trinidad K.', 'Cristóbal Y.', 'Valentina Z.', 'Renata J.',
];

// Dificultad relativa de cada habilidad para el curso (las nuevas de 3° cuestan más)
const SKILL_OFFSET: Record<string, number> = {
  placeValue: 0.9, add100: 0.7, sub100: 0.2, patterns: 0.5, times: -0.1, division: -0.6, fractions: -0.9, perimeter: -0.3,
};

const WEEKS = 8;

export function buildClassroom(seed = 2026): StudentRow[] {
  const rng = seeded(seed);
  const gauss = () => (rng() + rng() + rng() - 1.5) / 0.5;
  return NAMES.map((name, i) => {
    const ability = gauss() * 0.9 + 0.6;
    const engagement = Math.max(0.15, Math.min(1, 0.6 + gauss() * 0.25));
    const m: Partial<Record<SkillId, number>> = {};
    for (const s of CLASS_SKILLS) {
      const theta = ability + SKILL_OFFSET[s] + gauss() * 0.5;
      m[s] = mastery({ theta, attempts: 1, correct: 1 });
    }
    const weekly = Array.from({ length: WEEKS }, (_, w) =>
      Math.max(0, Math.round(engagement * (2 + w * 0.25) + gauss() * 0.8)),
    );
    const sessions = weekly.reduce((a, b) => a + b, 0);
    const average = CLASS_SKILLS.reduce((a, s) => a + (m[s] ?? 0), 0) / CLASS_SKILLS.length;
    return {
      id: `s${i}`,
      name,
      mastery: m,
      average,
      sessions,
      accuracy: Math.min(0.97, 0.45 + average * 0.5 + gauss() * 0.03),
      minutesThisWeek: weekly[WEEKS - 1] * int(rng, 7, 11),
      lastDaysAgo: weekly[WEEKS - 1] > 0 ? int(rng, 0, 4) : int(rng, 8, 16),
      weekly,
    };
  });
}

/** Fila del visitante, construida con su progreso real en esta demo. */
export function youRow(progress: Progress): StudentRow | null {
  if (progress.sessions.length === 0) return null;
  const m: Partial<Record<SkillId, number>> = {};
  for (const s of CLASS_SKILLS) if (progress.ratings[s]) m[s] = mastery(progress.ratings[s]);
  const practiced = Object.values(m) as number[];
  const total = progress.sessions.reduce((a, s) => a + s.total, 0);
  const correct = progress.sessions.reduce((a, s) => a + s.correct, 0);
  const last = progress.sessions[progress.sessions.length - 1];
  const weekAgo = Date.now() - 7 * 864e5;
  const thisWeek = progress.sessions.filter((s) => new Date(s.date).getTime() > weekAgo);
  return {
    id: 'you',
    name: '',
    isYou: true,
    mastery: m,
    average: practiced.length ? practiced.reduce((a, b) => a + b, 0) / practiced.length : 0,
    sessions: progress.sessions.length,
    accuracy: total ? correct / total : 0,
    minutesThisWeek: Math.round(thisWeek.reduce((a, s) => a + s.seconds, 0) / 60),
    lastDaysAgo: Math.floor((Date.now() - new Date(last.date).getTime()) / 864e5),
    weekly: [...Array(WEEKS - 1).fill(0), thisWeek.length],
  };
}

export interface ClassSummary {
  active: number;
  total: number;
  accuracy: number;
  minutes: number;
  skillAverages: { skill: SkillId; value: number }[];
  weeklySessions: number[];
  needSupport: { row: StudentRow; skill: SkillId; value: number }[];
}

export function summarize(rows: StudentRow[], skills: SkillId[] = CLASS_SKILLS): ClassSummary {
  const active = rows.filter((r) => r.lastDaysAgo !== null && r.lastDaysAgo <= 7).length;
  const skillAverages = skills.map((skill) => {
    const vals = rows.map((r) => r.mastery[skill]).filter((v): v is number => v !== undefined);
    return { skill, value: vals.reduce((a, b) => a + b, 0) / Math.max(vals.length, 1) };
  });
  const weeklySessions = Array.from({ length: WEEKS }, (_, w) => rows.reduce((a, r) => a + r.weekly[w], 0));
  // Necesitan apoyo: dominio bajo el 20 % en alguna habilidad; se muestra la más débil
  const needSupport = rows
    .filter((r) => !r.isYou)
    .map((row) => {
      const entries = (Object.entries(row.mastery) as [SkillId, number][]).filter(([s]) => skills.includes(s));
      if (!entries.length) return null;
      const [skill, value] = entries.sort((a, b) => a[1] - b[1])[0];
      return { row, skill, value };
    })
    .filter((x): x is { row: StudentRow; skill: SkillId; value: number } => x !== null && x.value < 0.2)
    .sort((a, b) => a.value - b.value);
  return {
    active,
    total: rows.length,
    accuracy: rows.length ? rows.reduce((a, r) => a + r.accuracy, 0) / rows.length : 0,
    minutes: rows.reduce((a, r) => a + r.minutesThisWeek, 0),
    skillAverages,
    weeklySessions,
    needSupport,
  };
}

export { MASTERY_THRESHOLD };

/** Construye las filas del panel docente a partir de los datos reales de la base de datos. */
export function rowsFromCloud(
  students: { id: string; display_name: string; consent: boolean }[],
  ratings: { student_id: string; skill: SkillId; theta: number; attempts: number; correct: number }[],
  sessions: { student_id: string; correct: number; total: number; seconds: number; created_at: string }[],
  skills: SkillId[],
  now = Date.now(),
): StudentRow[] {
  return students
    .filter((s) => s.consent)
    .map((s) => {
      const m: Partial<Record<SkillId, number>> = {};
      for (const r of ratings) if (r.student_id === s.id && skills.includes(r.skill)) m[r.skill] = mastery(r);
      const mine = sessions.filter((x) => x.student_id === s.id);
      const practiced = Object.values(m) as number[];
      const total = mine.reduce((a, x) => a + x.total, 0);
      const correct = mine.reduce((a, x) => a + x.correct, 0);
      const weekly = Array.from({ length: WEEKS }, (_, w) => {
        const end = now - (WEEKS - 1 - w) * 7 * 864e5;
        const start = end - 7 * 864e5;
        return mine.filter((x) => {
          const t = new Date(x.created_at).getTime();
          return t > start && t <= end;
        }).length;
      });
      const last = mine.reduce((a, x) => Math.max(a, new Date(x.created_at).getTime()), 0);
      return {
        id: s.id,
        name: s.display_name,
        mastery: m,
        average: practiced.length ? practiced.reduce((a, b) => a + b, 0) / practiced.length : 0,
        sessions: mine.length,
        accuracy: total ? correct / total : 0,
        minutesThisWeek: Math.round(
          mine.filter((x) => new Date(x.created_at).getTime() > now - 7 * 864e5).reduce((a, x) => a + x.seconds, 0) / 60,
        ),
        lastDaysAgo: last ? Math.floor((now - last) / 864e5) : null,
        weekly,
      };
    });
}

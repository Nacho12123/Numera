import { mastery, MASTERY_THRESHOLD } from './adaptive';
import type { Progress, SessionRecord, SkillId } from './types';

export type MedalId = 'first' | 'streak5' | 'streak10' | 'perfect' | 'master' | 'explorer' | 'dedicated';

export const MEDALS: { id: MedalId; icon: string }[] = [
  { id: 'first', icon: '✏️' },
  { id: 'streak5', icon: '🔥' },
  { id: 'streak10', icon: '⚡' },
  { id: 'perfect', icon: '🎯' },
  { id: 'master', icon: '🏆' },
  { id: 'explorer', icon: '🧭' },
  { id: 'dedicated', icon: '📚' },
];

/** Devuelve las medallas nuevas que se ganan con la sesión recién terminada. */
export function earnedMedals(progress: Progress, session: SessionRecord, sessionBestStreak: number): MedalId[] {
  const has = new Set(progress.medals);
  const earned: MedalId[] = [];
  const grant = (id: MedalId, condition: boolean) => {
    if (condition && !has.has(id)) earned.push(id);
  };
  grant('first', progress.sessions.length >= 1);
  grant('streak5', sessionBestStreak >= 5);
  grant('streak10', sessionBestStreak >= 10);
  grant('perfect', session.total >= 8 && session.correct === session.total);
  grant(
    'master',
    (Object.keys(progress.ratings) as SkillId[]).some((s) => mastery(progress.ratings[s]) >= MASTERY_THRESHOLD),
  );
  grant('explorer', new Set(progress.sessions.map((s) => s.grade)).size >= 4);
  grant('dedicated', progress.sessions.length >= 5);
  return earned;
}

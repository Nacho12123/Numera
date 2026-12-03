import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { emptyProgress } from '../engine/storage';
import { ProgressContext } from '../engine/ProgressContext';
import type { Grade, Progress, SkillId } from '../engine/types';
import { api, type CurrentStudent } from './api';

/**
 * Progreso del estudiante guardado en Supabase.
 * Expone la misma interfaz que la demo, así las pantallas de práctica se reutilizan tal cual:
 * cuando una sesión termina, se envían la sesión, las estimaciones de dominio y las medallas nuevas.
 */
export function CloudProgressProvider({ student, children }: { student: CurrentStudent; children: ReactNode }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const current = useRef<Progress | null>(null);

  useEffect(() => {
    let alive = true;
    api.studentProgress(student.id).then((data) => {
      if (!alive) return;
      const p: Progress = {
        ...emptyProgress(),
        name: student.display_name,
        ratings: Object.fromEntries(
          data.ratings.map((r) => [
            r.skill,
            { theta: r.theta, attempts: r.attempts, correct: r.correct, lastPracticed: r.last_practiced ?? undefined },
          ]),
        ),
        sessions: data.sessions.map((s) => ({
          date: s.created_at,
          grade: s.grade as Grade,
          correct: s.correct,
          total: s.total,
          points: s.points,
          seconds: s.seconds,
          skills: s.skills,
        })),
        medals: data.medals,
        points: data.sessions.reduce((a, s) => a + s.points, 0),
      };
      current.current = p;
      setProgress(p);
    });
    return () => {
      alive = false;
    };
  }, [student.id, student.display_name]);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    const prev = current.current;
    if (!prev) return;
    const next = fn(prev);
    current.current = next;
    setProgress(next);

    if (next.sessions.length > prev.sessions.length) {
      const session = next.sessions[next.sessions.length - 1];
      const ratings = session.skills
        .filter((s): s is SkillId => Boolean(next.ratings[s]))
        .map((skill) => ({ skill, rating: next.ratings[skill]! }));
      const medals = next.medals.filter((m) => !prev.medals.includes(m));
      setSaveError(null);
      api.recordSession(session, ratings, medals).catch((e: Error) => setSaveError(e.message));
    }
  }, []);

  if (!progress) {
    return (
      <div className="container page" aria-busy="true">
        <p className="loading-text">…</p>
      </div>
    );
  }

  return (
    <ProgressContext.Provider value={{ progress, update, basePath: '/app/estudiante', cloud: true, saveError, defaultGrade: student.grade }}>
      {children}
    </ProgressContext.Provider>
  );
}

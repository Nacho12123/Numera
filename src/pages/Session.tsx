import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { QuestionCard } from '../components/QuestionCard';
import { chooseLevel, chooseSkill, emptyRating, mastery, pointsFor, updateRating } from '../engine/adaptive';
import { generateQuestion } from '../engine/generators';
import { earnedMedals, MEDALS, type MedalId } from '../engine/medals';
import { useProgress } from '../engine/ProgressContext';
import { skillsForGrade } from '../engine/skills';
import type { Grade, Progress, Question, SessionRecord, SkillId } from '../engine/types';
import { useI18n } from '../i18n';
import './session.css';

const TOTAL = 10;

interface Result {
  correct: number;
  points: number;
  medals: MedalId[];
  skills: SkillId[];
}

export function Session() {
  const params = useParams();
  const grade = Number(params.grade) as Grade;
  const [run, setRun] = useState(0);
  const { basePath } = useProgress();
  if (![1, 2, 3, 4].includes(grade)) return <Navigate to={basePath} replace />;
  return <SessionRun key={`${grade}-${run}`} grade={grade} onRestart={() => setRun((r) => r + 1)} />;
}

function SessionRun({ grade, onRestart }: { grade: Grade; onRestart: () => void }) {
  const { t, tk, pct } = useI18n();
  const { progress, update, basePath, saveError } = useProgress();
  const [search] = useSearchParams();

  const pool = useMemo<SkillId[]>(() => {
    const all = skillsForGrade(grade).map((s) => s.id);
    const only = search.get('habilidad') as SkillId | null;
    return only && all.includes(only) ? [only] : all;
  }, [grade, search]);

  // Copia local de las estimaciones: se guardan al terminar la sesión
  const ratingsRef = useRef<Progress['ratings']>({ ...progress.ratings });
  const startRef = useRef(Date.now());
  const shownAtRef = useRef(Date.now());

  const nextQuestion = useCallback(
    (previous?: SkillId) => {
      const skill = chooseSkill(pool, ratingsRef.current, previous);
      shownAtRef.current = Date.now();
      return generateQuestion(skill, chooseLevel(ratingsRef.current[skill]));
    },
    [pool],
  );

  const [index, setIndex] = useState(0);
  const [question, setQuestion] = useState<Question>(() => nextQuestion());
  const [selected, setSelected] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [points, setPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [levelNote, setLevelNote] = useState<string | null>(null);
  const [practiced, setPracticed] = useState<SkillId[]>([]);
  const [result, setResult] = useState<Result | null>(null);

  const answer = useCallback(
    (choice: string) => {
      if (selected !== null) return;
      const ok = choice === question.answer;
      const seconds = (Date.now() - shownAtRef.current) / 1000;
      const before = ratingsRef.current[question.skill] ?? emptyRating();
      const after = updateRating(before, question.level, ok, seconds);
      ratingsRef.current = { ...ratingsRef.current, [question.skill]: after };

      const nextLevel = chooseLevel(after);
      setLevelNote(
        nextLevel > question.level
          ? t('session.levelUp', { n: nextLevel })
          : nextLevel < question.level
            ? t('session.levelDown', { n: nextLevel })
            : null,
      );
      setSelected(choice);
      setPracticed((p) => (p.includes(question.skill) ? p : [...p, question.skill]));
      if (ok) {
        const s = streak + 1;
        setStreak(s);
        setBestStreak((b) => Math.max(b, s));
        setPoints((p) => p + pointsFor(question.level, streak));
        setCorrectCount((c) => c + 1);
      } else {
        setStreak(0);
      }
    },
    [question, selected, streak, t],
  );

  const finish = () => {
    const record: SessionRecord = {
      date: new Date().toISOString(),
      grade,
      correct: correctCount,
      total: TOTAL,
      points,
      seconds: Math.round((Date.now() - startRef.current) / 1000),
      skills: practiced,
    };
    const next: Progress = {
      ...progress,
      ratings: ratingsRef.current,
      sessions: [...progress.sessions, record].slice(-200),
      points: progress.points + points,
      bestStreak: Math.max(progress.bestStreak, bestStreak),
    };
    const medals = earnedMedals(next, record, bestStreak);
    update(() => ({ ...next, medals: [...progress.medals, ...medals] }));
    setResult({ correct: correctCount, points, medals, skills: practiced });
  };

  const advance = () => {
    if (index + 1 >= TOTAL) return finish();
    setIndex((i) => i + 1);
    setQuestion(nextQuestion(question.skill));
    setSelected(null);
    setLevelNote(null);
  };

  if (result) {
    return (
      <section className="container page results">
        <div className="results-card panel">
          <h1>{t('results.title')}</h1>
          <p className="results-score">{t('results.score', { c: result.correct, t: TOTAL })}</p>
          <p className="results-points">{t('results.points', { n: result.points })}</p>
          {result.medals.length > 0 && (
            <div className="results-medals">
              <h2>{t('results.newMedals')}</h2>
              <ul>
                {result.medals.map((id) => (
                  <li key={id}>
                    <span className="medal-big" aria-hidden="true">
                      {MEDALS.find((m) => m.id === id)?.icon}
                    </span>
                    <strong>{tk(`medal.${id}`)}</strong>
                    <span>{tk(`medal.${id}.desc`)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="results-skills">
            <h2>{t('results.skills')}</h2>
            <ul>
              {result.skills.map((s) => {
                const m = mastery(ratingsRef.current[s]);
                return (
                  <li key={s}>
                    <span>{tk(`skill.${s}`)}</span>
                    <span className="skill-meter" aria-hidden="true">
                      <span style={{ width: `${m * 100}%` }} />
                    </span>
                    <strong>{pct(m)}</strong>
                  </li>
                );
              })}
            </ul>
          </div>
          {saveError && (
            <p className="results-error" role="alert">
              {t('app.saveError')}
            </p>
          )}
          <div className="results-actions">
            <button type="button" className="btn btn-primary" onClick={onRestart}>
              {t('results.again')}
            </button>
            <Link to={basePath} className="btn btn-secondary">
              {t('results.back')}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const ok = selected === question.answer;

  return (
    <section className="session grid-paper">
      <div className="container session-inner">
        <div className="session-bar">
          <Link to={basePath} className="btn btn-ghost">
            ✕ {t('session.exit')}
          </Link>
          <div className="session-progress" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={index + (selected ? 1 : 0)} aria-label={t('session.question', { n: index + 1, total: TOTAL })}>
            <span style={{ width: `${((index + (selected ? 1 : 0)) / TOTAL) * 100}%` }} />
          </div>
          <dl className="session-stats">
            <div>
              <dt>{t('session.streak')}</dt>
              <dd className={streak >= 3 ? 'hot' : ''}>{streak >= 3 ? `🔥 ${streak}` : streak}</dd>
            </div>
            <div>
              <dt>{t('session.points')}</dt>
              <dd>{points}</dd>
            </div>
          </dl>
        </div>

        <div className="session-card">
          <p className="session-meta">
            {t('session.question', { n: index + 1, total: TOTAL })} · {tk(`skill.${question.skill}`)} ·{' '}
            <span className="level-meter" aria-label={`${question.level}/5`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={n <= question.level ? 'on' : ''} />
              ))}
            </span>
          </p>
          <QuestionCard question={question} selected={selected} onAnswer={answer} />
        </div>

        <div className={`session-feedback${selected ? ' is-open' : ''}${ok ? ' ok' : ' no'}`} aria-live="assertive">
          {selected && (
            <>
              <div>
                <strong>{ok ? t('session.correct') : t('session.wrong', { answer: question.choiceKind === 'shape' ? tk(`shape.${question.answer}`) : question.answer })}</strong>
                {levelNote && <span>{levelNote}</span>}
              </div>
              <button type="button" className="btn btn-primary" onClick={advance} autoFocus>
                {index + 1 >= TOTAL ? t('session.finish') : t('session.continue')}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

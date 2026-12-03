import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { mastery } from '../engine/adaptive';
import { MEDALS } from '../engine/medals';
import { useProgress } from '../engine/ProgressContext';
import { GRADES, skillsForGrade } from '../engine/skills';
import type { Grade, SkillId } from '../engine/types';
import { useI18n } from '../i18n';
import './practice.css';

export function Practice() {
  const { t, tk, pct } = useI18n();
  const { progress, update, reset, basePath, cloud, defaultGrade } = useProgress();
  const navigate = useNavigate();
  const [grade, setGrade] = useState<Grade>(() => progress.sessions.at(-1)?.grade ?? defaultGrade ?? 1);
  const [confirmReset, setConfirmReset] = useState(false);

  const start = (skill?: SkillId) => navigate(`${basePath}/${grade}${skill ? `?habilidad=${skill}` : ''}`);

  return (
    <section className="container page">
      <div className="practice-top">
        <div className="page-head">
          <h1>{t('practice.title')}</h1>
          <p>{t('practice.lead')}</p>
        </div>
        <div className="player-card panel">
          {cloud ? (
            <p className="player-name-fixed">{progress.name}</p>
          ) : (
            <label className="player-name">
              {t('practice.name')}
              <input
                value={progress.name}
                maxLength={24}
                placeholder={t('practice.namePlaceholder')}
                onChange={(e) => update((p) => ({ ...p, name: e.target.value }))}
              />
            </label>
          )}
          <p className="player-points">
            <strong>{progress.points.toLocaleString()}</strong> {t('practice.points')}
          </p>
          <div>
            <p className="player-medals-title">{t('practice.medals')}</p>
            <ul className="medal-row">
              {MEDALS.map((m) => {
                const has = progress.medals.includes(m.id);
                return (
                  <li key={m.id} className={has ? 'has' : ''} title={`${tk(`medal.${m.id}`)}: ${tk(`medal.${m.id}.desc`)}`}>
                    <span aria-hidden="true">{m.icon}</span>
                    <span className="visually-hidden">
                      {tk(`medal.${m.id}`)} {has ? '✓' : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      <div className="grade-tabs" role="tablist" aria-label={t('practice.title')}>
        {GRADES.map((g) => (
          <button key={g} role="tab" type="button" aria-selected={g === grade} onClick={() => setGrade(g)}>
            {t('practice.grade', { n: g })}
          </button>
        ))}
      </div>

      <div className="skill-grid" role="tabpanel">
        <button type="button" className="skill-tile skill-mix" onClick={() => start()}>
          <span className="skill-name">{t('practice.mix')}</span>
          <span className="skill-meta">{t('practice.mixHint')}</span>
          <span className="btn btn-highlight skill-go">{t('practice.start')}</span>
        </button>
        {skillsForGrade(grade).map((s) => {
          const r = progress.ratings[s.id];
          const m = mastery(r);
          return (
            <button key={s.id} type="button" className="skill-tile" onClick={() => start(s.id)}>
              <span className="skill-strand">{tk(`strand.${s.strand}`)}</span>
              <span className="skill-name">{tk(`skill.${s.id}`)}</span>
              <span className="skill-meter" aria-hidden="true">
                <span style={{ width: `${r ? m * 100 : 0}%` }} />
              </span>
              <span className="skill-meta">{r ? `${t('practice.mastery')}: ${pct(m)}` : t('practice.noData')}</span>
            </button>
          );
        })}
      </div>

      {reset && progress.sessions.length > 0 && (
        <button
          type="button"
          className="btn btn-ghost reset-btn"
          onClick={() => {
            if (confirmReset) {
              reset?.();
              setConfirmReset(false);
            } else setConfirmReset(true);
          }}
          onBlur={() => setConfirmReset(false)}
        >
          {confirmReset ? t('practice.resetConfirm') : t('practice.reset')}
        </button>
      )}
    </section>
  );
}

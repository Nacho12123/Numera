import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart } from '../components/Charts';
import { chooseLevel, emptyRating, mastery, probability, updateRating } from '../engine/adaptive';
import type { SkillRating } from '../engine/types';
import { useI18n } from '../i18n';
import './engine.css';

export function Engine() {
  const { t, pct } = useI18n();
  const [rating, setRating] = useState<SkillRating>(emptyRating);
  const [history, setHistory] = useState<number[]>(() => [mastery(emptyRating())]);

  const level = chooseLevel(rating);
  const answer = (ok: boolean) => {
    const next = updateRating(rating, level, ok);
    setRating(next);
    setHistory((h) => [...h, mastery(next)].slice(-30));
  };
  const reset = () => {
    setRating(emptyRating());
    setHistory([mastery(emptyRating())]);
  };

  return (
    <section className="container page engine">
      <div className="page-head">
        <h1>{t('engine.title')}</h1>
        <p>{t('engine.lead')}</p>
      </div>

      <ol className="engine-steps">
        {[1, 2, 3].map((n) => (
          <li key={n}>
            <span className="step-n" aria-hidden="true">
              {n}
            </span>
            <h2>{t(`engine.step${n}.title` as 'engine.step1.title')}</h2>
            <p>{t(`engine.step${n}.body` as 'engine.step1.body')}</p>
          </li>
        ))}
      </ol>

      <section className="panel simulator" aria-labelledby="sim-title">
        <div className="sim-controls">
          <h2 id="sim-title">{t('engine.simTitle')}</h2>
          <p>{t('engine.simLead')}</p>
          <div className="sim-buttons">
            <button type="button" className="btn sim-ok" onClick={() => answer(true)}>
              ✓ {t('engine.simCorrect')}
            </button>
            <button type="button" className="btn sim-no" onClick={() => answer(false)}>
              ✗ {t('engine.simWrong')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              {t('engine.simReset')}
            </button>
          </div>
          <dl className="sim-readout" aria-live="polite">
            <div>
              <dt>{t('engine.simLevel')}</dt>
              <dd>
                <span className="level-meter">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={n <= level ? 'on' : ''} />
                  ))}
                </span>{' '}
                {level}
              </dd>
            </div>
            <div>
              <dt>{t('engine.simChance')}</dt>
              <dd>{pct(probability(rating.theta, level))}</dd>
            </div>
            <div>
              <dt>{t('engine.simMastery')}</dt>
              <dd>{pct(mastery(rating))}</dd>
            </div>
            <div>
              <dt>θ</dt>
              <dd>{rating.theta.toFixed(2)}</dd>
            </div>
          </dl>
        </div>
        <figure className="sim-chart">
          <figcaption>{t('engine.simHistory')}</figcaption>
          <LineChart values={history} labels={history.map((_, i) => String(i))} format={pct} domainMax={1} height={240} />
        </figure>
      </section>

      <p className="engine-cta">
        <Link to="/practicar" className="btn btn-primary">
          {t('hero.ctaPractice')}
        </Link>
      </p>
    </section>
  );
}

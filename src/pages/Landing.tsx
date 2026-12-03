import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MasteryBars } from '../components/Charts';
import { HeroDemo } from '../components/HeroDemo';
import { CONTACT_EMAIL, GITHUB_URL } from '../config';
import { buildClassroom, MASTERY_THRESHOLD, summarize } from '../data/classroom';
import { useI18n } from '../i18n';
import './landing.css';

const FEATURE_ICONS: Record<string, JSX.Element> = {
  adaptive: (
    <path d="M6 34 L16 24 L24 30 L36 14 M28 14h8v8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  ),
  play: (
    <path d="M22 6l4.6 9.6 10.4 1.4-7.6 7.2 1.9 10.4L22 29.6 12.7 34.6l1.9-10.4L7 17l10.4-1.4z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
  ),
  teacher: (
    <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
      <path d="M8 36V22M17 36V12M26 36V18M35 36V8" />
    </g>
  ),
  curriculum: (
    <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7" y="7" width="12" height="12" rx="2" />
      <rect x="25" y="7" width="12" height="12" rx="2" />
      <rect x="7" y="25" width="12" height="12" rx="2" />
      <circle cx="31" cy="31" r="6" />
    </g>
  ),
};

export function Landing() {
  const { t, tk, pct } = useI18n();
  const location = useLocation();
  const summary = useMemo(() => summarize(buildClassroom()), []);

  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash]);

  return (
    <>
      <section className="hero grid-paper">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1>{t('hero.title')}</h1>
            <p className="hero-lead">{t('hero.lead')}</p>
            <div className="hero-ctas">
              <Link to="/practicar" className="btn btn-primary">
                {t('hero.ctaPractice')}
              </Link>
              <Link to="/docente" className="btn btn-secondary">
                {t('hero.ctaTeacher')}
              </Link>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section className="section problem">
        <div className="container narrow">
          <h2>{t('problem.title')}</h2>
          <p>{t('problem.body')}</p>
        </div>
      </section>

      <section className="section" aria-labelledby="features-title">
        <div className="container">
          <h2 id="features-title" className="section-title">
            {t('features.title')}
          </h2>
          <ul className="features">
            {(['adaptive', 'play', 'teacher', 'curriculum'] as const).map((f) => (
              <li key={f}>
                <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true" className="feature-icon">
                  {FEATURE_ICONS[f]}
                </svg>
                <h3>{tk(`features.${f}.title`)}</h3>
                <p>{tk(`features.${f}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section how grid-paper" aria-labelledby="how-title">
        <div className="container how-grid">
          <div>
            <h2 id="how-title" className="section-title">
              {t('how.title')}
            </h2>
            <ol className="steps">
              {[1, 2, 3].map((n) => (
                <li key={n}>
                  <span className="step-n" aria-hidden="true">
                    {n}
                  </span>
                  <div>
                    <h3>{tk(`how.${n}.title`)}</h3>
                    <p>{tk(`how.${n}.body`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <figure className="panel teacher-peek">
            <figcaption>
              <strong>{t('teacher.mastery')}</strong>
              <span>{t('teacher.class')}</span>
            </figcaption>
            <MasteryBars
              data={summary.skillAverages.map((s) => ({ label: tk(`skill.${s.skill}`), value: s.value }))}
              threshold={MASTERY_THRESHOLD}
              format={pct}
            />
            <Link to="/docente" className="btn btn-secondary">
              {t('hero.ctaTeacher')}
            </Link>
          </figure>
        </div>
      </section>

      <section className="section" aria-labelledby="plans-title">
        <div className="container">
          <h2 id="plans-title" className="section-title">
            {t('plans.title')}
          </h2>
          <div className="plans">
            <article className="plan">
              <h3>{t('plans.family.name')}</h3>
              <p>{t('plans.family.body')}</p>
              <ul>
                {[1, 2, 3].map((n) => (
                  <li key={n}>{tk(`plans.family.f${n}`)}</li>
                ))}
              </ul>
              <Link to="/#contacto" className="btn btn-secondary">
                {t('plans.cta')}
              </Link>
            </article>
            <article className="plan plan-featured">
              <h3>{t('plans.school.name')}</h3>
              <p>{t('plans.school.body')}</p>
              <ul>
                {[1, 2, 3, 4].map((n) => (
                  <li key={n}>{tk(`plans.school.f${n}`)}</li>
                ))}
              </ul>
              <Link to="/#contacto" className="btn btn-highlight">
                {t('plans.cta')}
              </Link>
            </article>
          </div>
        </div>
      </section>

      <ContactSection />
    </>
  );
}

function ContactSection() {
  const { t } = useI18n();
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body = `${data.get('message')}\n\n${data.get('name')} — ${data.get('school')}\n${data.get('email')}`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Demo Saintbit Mate')}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <section id="contacto" className="section contact" aria-labelledby="contact-title">
      <div className="container contact-grid">
        <div>
          <h2 id="contact-title">{t('contact.title')}</h2>
          <p className="contact-lead">{t('contact.body')}</p>
        </div>
        {CONTACT_EMAIL ? (
          <form className="contact-form" onSubmit={submit}>
            <label>
              {t('contact.name')}
              <input name="name" required autoComplete="name" />
            </label>
            <label>
              {t('contact.email')}
              <input name="email" type="email" required autoComplete="email" />
            </label>
            <label className="full">
              {t('contact.school')}
              <input name="school" autoComplete="organization" />
            </label>
            <label className="full">
              {t('contact.message')}
              <textarea name="message" rows={4} />
            </label>
            <button className="btn btn-highlight" type="submit">
              {t('contact.send')}
            </button>
            {sent && (
              <p className="contact-sent" role="status">
                {t('contact.sent')}
              </p>
            )}
          </form>
        ) : (
          <div className="contact-form">
            <p>{t('contact.noEmail')}</p>
            <a className="btn btn-highlight" href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        )}
      </div>
    </section>
  );
}

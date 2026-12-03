import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { CONTACT_EMAIL, GITHUB_URL } from '../config';
import { useI18n, type Lang } from '../i18n';
import { useAuth } from '../lib/auth';
import { isCloudConfigured } from '../lib/supabase';
import './layout.css';

export function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
        <rect width="40" height="40" rx="9" fill="var(--ink)" />
        <path d="M10 0v40M20 0v40M30 0v40M0 10h40M0 20h40M0 30h40" stroke="#2f4fa8" strokeWidth="1" />
        <path d="M7 4v32" stroke="var(--margin)" strokeWidth="2.5" />
        <path d="M15 20h15M22.5 12.5v15" stroke="var(--pencil)" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span className="logo-text">
        Numera
      </span>
    </span>
  );
}

export function Layout() {
  const { t, lang, setLang } = useI18n();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { profile, student } = useAuth();
  const accountPath = profile ? (profile.role === 'teacher' ? '/app/docente' : '/app/apoderado') : student ? '/app/estudiante' : '/entrar';

  useEffect(() => {
    setOpen(false);
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  const links = [
    { to: '/practicar', label: t('nav.practice') },
    { to: '/docente', label: t('nav.teacher') },
    { to: '/motor', label: t('nav.engine') },
  ];

  return (
    <>
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <header className="site-header">
        <div className="container header-row">
          <Link to="/" className="logo-link" aria-label="Numera">
            <Logo />
          </Link>
          <button
            type="button"
            className="menu-toggle btn btn-ghost"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => setOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span className="visually-hidden">Menú</span>
          </button>
          <nav id="site-nav" className={`site-nav${open ? ' is-open' : ''}`}>
            <ul>
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to}>{l.label}</NavLink>
                </li>
              ))}
            </ul>
            <div className="lang-switch" role="group" aria-label={t('nav.language')}>
              {(['es', 'en'] as Lang[]).map((l) => (
                <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
            {isCloudConfigured && (
              <Link to={accountPath} className="btn btn-secondary nav-cta">
                {profile || student ? t('nav.myAccount') : t('nav.signIn')}
              </Link>
            )}
            <Link to="/#contacto" className="btn btn-highlight nav-cta">
              {t('nav.contact')}
            </Link>
          </nav>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container footer-row">
          <Logo />
          <div className="footer-text">
            <p>{t('footer.made')}</p>
            {!isCloudConfigured && <p>{t('footer.demo')}</p>}
          </div>
          <ul className="footer-links">
            <li>
              <Link to="/privacidad">{t('footer.privacy')}</Link>
            </li>
            <li>
              <Link to="/terminos">{t('footer.terms')}</Link>
            </li>
            <li>
              <a href={GITHUB_URL} target="_blank" rel="noreferrer">
                GitHub
              </a>
            </li>
            {CONTACT_EMAIL && (
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              </li>
            )}
          </ul>
        </div>
      </footer>
    </>
  );
}

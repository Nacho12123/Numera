import { useState, type FormEvent } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { api, type RosterEntry } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CloudProgressProvider } from '../../lib/CloudProgress';
import { AVATARS, PIN_ICONS } from '../../lib/pictures';
import { isCloudConfigured } from '../../lib/supabase';
import { Loading, NotConfigured } from './common';

type Step = 'code' | 'name' | 'pin';

/** Ingreso del estudiante: código de curso → nombre → 3 dibujos. */
export function StudentLogin() {
  const { t } = useI18n();
  const auth = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [chosen, setChosen] = useState<RosterEntry | null>(null);
  const [pin, setPin] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isCloudConfigured) return <NotConfigured />;
  if (auth.ready && auth.student) return <Navigate to="/app/estudiante" replace />;

  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const list = await api.roster(code);
      if (!list.length) setError(t('student.err.empty'));
      else {
        setRoster(list);
        setStep('name');
      }
    } catch {
      setError(t('student.err.generic'));
    } finally {
      setBusy(false);
    }
  };

  const tap = async (i: number) => {
    if (busy || !chosen) return;
    const next = [...pin, i];
    setPin(next);
    setError(null);
    if (next.length < 3) return;
    setBusy(true);
    try {
      const res = await api.studentLogin(code, chosen.student_id, next.join('-'));
      if (res.ok) {
        await auth.refresh();
        navigate('/app/estudiante', { replace: true });
        return;
      }
      setError(t(`student.err.${res.error === 'not_found' || res.error === 'no_session' ? 'generic' : res.error!}` as 'student.err.generic'));
    } catch {
      setError(t('student.err.generic'));
    }
    setPin([]);
    setBusy(false);
  };

  return (
    <section className="container app-page">
      <div className="app-card app-narrow">
        <h1>{t('student.title')}</h1>

        {step === 'code' && (
          <form onSubmit={submitCode} style={{ display: 'grid', gap: '1rem' }}>
            <label className="field">
              {t('student.codeLabel')}
              <input
                className="code-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                inputMode="text"
                required
              />
              <small>{t('student.codeHint')}</small>
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary" type="submit" disabled={busy || code.length < 6}>
              {t('student.continue')}
            </button>
          </form>
        )}

        {step === 'name' && (
          <>
            <h2>{t('student.pickName')}</h2>
            <div className="name-grid">
              {roster.map((r) => (
                <button
                  key={r.student_id}
                  type="button"
                  className="name-btn"
                  onClick={() => {
                    setChosen(r);
                    setPin([]);
                    setStep('pin');
                  }}
                >
                  <span className="avatar" aria-hidden="true">
                    {AVATARS[r.avatar] ?? AVATARS[0]}
                  </span>
                  {r.display_name}
                </button>
              ))}
            </div>
            <button type="button" className="link-btn" onClick={() => setStep('code')}>
              {t('app.back')}
            </button>
          </>
        )}

        {step === 'pin' && chosen && (
          <>
            <h2>
              {AVATARS[chosen.avatar]} {t('student.hello', { name: chosen.display_name })}
            </h2>
            <p className="app-lead">{t('student.pickPin')}</p>
            <div className="pin-slots" aria-live="polite">
              {[0, 1, 2].map((i) => (
                <span key={i} className={pin[i] !== undefined ? 'filled' : ''}>
                  {pin[i] !== undefined ? PIN_ICONS[pin[i]] : ''}
                </span>
              ))}
            </div>
            <div className="pin-pad">
              {PIN_ICONS.map((icon, i) => (
                <button key={i} type="button" onClick={() => tap(i)} disabled={busy} aria-label={`${i + 1}`}>
                  {icon}
                </button>
              ))}
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'space-between' }}>
              <button type="button" className="link-btn" onClick={() => setStep('name')}>
                {t('app.back')}
              </button>
              <button type="button" className="link-btn" onClick={() => setPin([])} disabled={!pin.length}>
                {t('student.clear')}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/** Área del estudiante con sesión: la práctica guarda el progreso en la nube. */
export function StudentShell() {
  const { t } = useI18n();
  const { ready, student, signOut } = useAuth();
  const navigate = useNavigate();
  if (!isCloudConfigured) return <NotConfigured />;
  if (!ready) return <Loading />;
  if (!student) return <Navigate to="/estudiante" replace />;

  return (
    <CloudProgressProvider student={student}>
      <div className="container no-print" style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1rem' }}>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            await signOut();
            navigate('/estudiante');
          }}
        >
          {AVATARS[student.avatar]} {t('app.signOut')}
        </button>
      </div>
      <Outlet />
    </CloudProgressProvider>
  );
}

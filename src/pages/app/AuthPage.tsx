import { useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useI18n } from '../../i18n';
import type { Role } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { isCloudConfigured } from '../../lib/supabase';
import { authErrorText, NotConfigured } from './common';

type Mode = 'signin' | 'signup' | 'forgot';

/** Ingreso y registro de docentes (/acceso/docente) y apoderados (/acceso/apoderado). */
export function AuthPage() {
  const { t } = useI18n();
  const params = useParams();
  const role: Role | null = params.role === 'docente' ? 'teacher' : params.role === 'apoderado' ? 'parent' : null;
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!isCloudConfigured) return <NotConfigured />;
  if (!role) return <Navigate to="/entrar" replace />;
  if (auth.ready && auth.profile) {
    if (auth.profile.role === role) return <Navigate to={role === 'teacher' ? '/app/docente' : '/app/apoderado'} replace />;
  }
  const wrongRole = auth.ready && auth.profile && auth.profile.role !== role;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') ?? '').trim();
    const password = String(f.get('password') ?? '');
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'signin') {
        await auth.signIn(email, password);
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('password');
        const { needsConfirmation } = await auth.signUp(role, email, password, String(f.get('fullName') ?? '').trim(), String(f.get('school') ?? '').trim());
        if (needsConfirmation) {
          setInfo(t('auth.confirmSent'));
          setMode('signin');
        }
      } else {
        await auth.resetPassword(email);
        setInfo(t('auth.resetSent'));
      }
    } catch (err) {
      setError(authErrorText((err as Error).message, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="container app-page">
      <div className="app-card app-narrow">
        <h1>{role === 'teacher' ? t('auth.teacherTitle') : t('auth.parentTitle')}</h1>

        {wrongRole ? (
          <>
            <p className="form-error">{t('auth.wrongRole', { role: auth.profile!.role === 'teacher' ? t('auth.roleTeacher') : t('auth.roleParent') })}</p>
            <button type="button" className="btn btn-secondary" onClick={() => auth.signOut()}>
              {t('app.signOut')}
            </button>
          </>
        ) : (
          <>
            {mode !== 'forgot' && (
              <div className="tabs" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'signin'} onClick={() => setMode('signin')}>
                  {t('auth.signIn')}
                </button>
                <button type="button" role="tab" aria-selected={mode === 'signup'} onClick={() => setMode('signup')}>
                  {t('auth.signUp')}
                </button>
              </div>
            )}

            <form onSubmit={submit} className="app-form" style={{ display: 'grid', gap: '1rem' }}>
              {mode === 'signup' && (
                <>
                  <label className="field">
                    {t('auth.fullName')}
                    <input name="fullName" required maxLength={80} autoComplete="name" />
                  </label>
                  {role === 'teacher' && (
                    <label className="field">
                      {t('auth.school')}
                      <input name="school" maxLength={120} autoComplete="organization" />
                    </label>
                  )}
                </>
              )}
              <label className="field">
                {t('auth.email')}
                <input name="email" type="email" required autoComplete="email" />
              </label>
              {mode !== 'forgot' && (
                <label className="field">
                  {t('auth.password')}
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={mode === 'signup' ? 8 : undefined}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  />
                  {mode === 'signup' && <small>{t('auth.passwordHint')}</small>}
                </label>
              )}
              {mode === 'signup' && (
                <label className="check">
                  <input type="checkbox" required />
                  <span>
                    {t('auth.acceptPrefix')} <Link to="/terminos">{t('auth.terms')}</Link> {t('auth.and')}{' '}
                    <Link to="/privacidad">{t('auth.privacy')}</Link>.
                  </span>
                </label>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              {info && (
                <p className="form-ok" role="status">
                  {info}
                </p>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {mode === 'signin' ? t('auth.signIn') : mode === 'signup' ? t('auth.signUp') : t('auth.sendReset')}
              </button>
            </form>

            {mode === 'signin' && (
              <button type="button" className="link-btn" onClick={() => setMode('forgot')}>
                {t('auth.forgot')}
              </button>
            )}
            {mode === 'forgot' && (
              <button type="button" className="link-btn" onClick={() => setMode('signin')}>
                {t('app.back')}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Se muestra al volver desde el correo de "recuperar contraseña". */
export function NewPassword() {
  const { t } = useI18n();
  const { updatePassword } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    if (password.length < 8) return setError(t('auth.err.weak'));
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err) {
      setError(authErrorText((err as Error).message, t));
    }
  };

  return (
    <section className="container app-page">
      <form className="app-card app-narrow" onSubmit={submit}>
        <h1>{t('auth.newPasswordTitle')}</h1>
        {done ? (
          <p className="form-ok">{t('auth.passwordSaved')}</p>
        ) : (
          <>
            <label className="field">
              {t('auth.password')}
              <input name="password" type="password" required minLength={8} autoComplete="new-password" />
              <small>{t('auth.passwordHint')}</small>
            </label>
            {error && <p className="form-error">{error}</p>}
            <button className="btn btn-primary" type="submit">
              {t('auth.savePassword')}
            </button>
          </>
        )}
      </form>
    </section>
  );
}

import { useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useI18n } from '../../i18n';
import type { Role } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { isCloudConfigured } from '../../lib/supabase';
import './app.css';

export function NotConfigured() {
  const { t } = useI18n();
  return (
    <section className="container app-page">
      <div className="app-card app-narrow">
        <h1>{t('app.notConfigured.title')}</h1>
        <p className="app-lead">{t('app.notConfigured.body')}</p>
        <Link to="/practicar" className="btn btn-primary">
          {t('app.tryDemo')}
        </Link>
      </div>
    </section>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <section className="container app-page" aria-busy="true">
      <p className="loading-text">{t('app.loading')}</p>
    </section>
  );
}

/** Protege una pantalla para docentes o apoderados con sesión iniciada. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { ready, profile } = useAuth();
  if (!isCloudConfigured) return <NotConfigured />;
  if (!ready) return <Loading />;
  if (!profile || profile.role !== role) return <Navigate to={`/acceso/${role === 'teacher' ? 'docente' : 'apoderado'}`} replace />;
  return <>{children}</>;
}

/** Botón que pide un segundo toque antes de una acción destructiva. */
export function ConfirmButton({
  onConfirm,
  children,
  className = 'btn btn-ghost danger',
  confirmLabel,
}: {
  onConfirm: () => void;
  children: ReactNode;
  className?: string;
  confirmLabel?: string;
}) {
  const { t } = useI18n();
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? (confirmLabel ?? t('app.confirm')) : children}
    </button>
  );
}

/** Traduce los mensajes de error de Supabase Auth a textos para el usuario. */
export function authErrorText(msg: string, t: ReturnType<typeof useI18n>['t']) {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return t('auth.err.invalid');
  if (m.includes('already registered') || m.includes('already exists')) return t('auth.err.exists');
  if (m.includes('not confirmed')) return t('auth.err.unconfirmed');
  if (m.includes('password')) return t('auth.err.weak');
  return t('auth.err.generic', { msg });
}

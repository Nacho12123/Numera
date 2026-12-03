import { Link, Navigate } from 'react-router-dom';
import { useI18n } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { isCloudConfigured } from '../../lib/supabase';
import { NotConfigured } from './common';

/** Elegir perfil: estudiante, docente o apoderado. */
export function Enter() {
  const { t } = useI18n();
  const { ready, profile, student } = useAuth();
  if (!isCloudConfigured) return <NotConfigured />;
  if (ready && profile) return <Navigate to={profile.role === 'teacher' ? '/app/docente' : '/app/apoderado'} replace />;
  if (ready && student) return <Navigate to="/app/estudiante" replace />;

  return (
    <section className="container app-page">
      <div className="page-head">
        <h1>{t('enter.title')}</h1>
        <p>{t('enter.lead')}</p>
      </div>
      <div className="role-grid">
        <Link to="/estudiante" className="role-card primary">
          <span className="role-emoji" aria-hidden="true">
            ✏️
          </span>
          <strong>{t('enter.student')}</strong>
          <span>{t('enter.studentHint')}</span>
        </Link>
        <Link to="/acceso/docente" className="role-card">
          <span className="role-emoji" aria-hidden="true">
            📊
          </span>
          <strong>{t('enter.teacher')}</strong>
          <span>{t('enter.teacherHint')}</span>
        </Link>
        <Link to="/acceso/apoderado" className="role-card">
          <span className="role-emoji" aria-hidden="true">
            🏠
          </span>
          <strong>{t('enter.parent')}</strong>
          <span>{t('enter.parentHint')}</span>
        </Link>
      </div>
    </section>
  );
}

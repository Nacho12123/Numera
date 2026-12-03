import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MasteryBars } from '../../components/Charts';
import { mastery, MASTERY_THRESHOLD } from '../../engine/adaptive';
import type { SkillId } from '../../engine/types';
import { useI18n } from '../../i18n';
import { api, type RatingDb, type SessionDb, type StudentDb } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { AVATARS } from '../../lib/pictures';
import { ConfirmButton } from './common';

interface Child {
  student: StudentDb;
  ratings: RatingDb[];
  sessions: SessionDb[];
}

export function ParentHome() {
  const { t } = useI18n();
  const { profile, signOut } = useAuth();
  const [children, setChildren] = useState<Child[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const load = useCallback(async () => {
    try {
      const students = await api.children();
      const withData = await Promise.all(
        students.map(async (student) => {
          const p = student.consent ? await api.studentProgress(student.id) : { ratings: [], sessions: [] };
          return { student, ratings: p.ratings, sessions: p.sessions };
        }),
      );
      setChildren(withData);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const link = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const code = String(new FormData(form).get('code') ?? '');
    setError(null);
    setOk(false);
    try {
      const res = await api.linkGuardian(code);
      if (!res.ok) return setError(t(`papp.err.${res.error}` as 'papp.err.not_found'));
      setOk(true);
      form.reset();
      load();
    } catch (err) {
      setError(t('app.error', { msg: (err as Error).message }));
    }
  };

  const act = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section className="container app-page">
      <div className="app-head">
        <div>
          <h1>{t('papp.title')}</h1>
          <p className="app-lead">{profile?.full_name}</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => signOut()}>
          {t('app.signOut')}
        </button>
      </div>

      <form className="panel" onSubmit={link} style={{ display: 'grid', gap: '0.9rem', maxWidth: 560, marginBottom: '2rem' }}>
        <p className="app-lead">{t('papp.lead')}</p>
        <label className="field">
          {t('papp.code')}
          <input name="code" required maxLength={8} className="code-input" autoComplete="off" autoCapitalize="characters" />
        </label>
        <label className="check">
          <input type="checkbox" required />
          <span>
            {t('papp.consentText')} <Link to="/privacidad">{t('auth.privacy')}</Link>.
          </span>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {ok && (
          <p className="form-ok" role="status">
            {t('papp.linked')}
          </p>
        )}
        <button type="submit" className="btn btn-primary" style={{ justifySelf: 'start' }}>
          {t('papp.link')}
        </button>
      </form>

      {children === null ? (
        <p className="loading-text">{t('app.loading')}</p>
      ) : children.length === 0 ? (
        <p className="empty-state">{t('papp.empty')}</p>
      ) : (
        <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {children.map((c) => (
            <ChildCard
              key={c.student.id}
              child={c}
              onRevoke={() => act(() => api.revokeConsent(c.student.id))}
              onReauthorize={() => act(() => api.linkGuardian(c.student.guardian_code))}
              onUnlink={() => act(() => api.unlinkGuardian(c.student.id))}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ChildCard({
  child,
  onRevoke,
  onReauthorize,
  onUnlink,
}: {
  child: Child;
  onRevoke: () => void;
  onReauthorize: () => void;
  onUnlink: () => void;
}) {
  const { t, tk, pct, lang } = useI18n();
  const { student, ratings, sessions } = child;
  const total = sessions.reduce((a, s) => a + s.total, 0);
  const correct = sessions.reduce((a, s) => a + s.correct, 0);
  const last = sessions.at(-1);

  return (
    <article className="panel child-card">
      <div className="child-head">
        <span className="avatar" aria-hidden="true">
          {AVATARS[student.avatar]}
        </span>
        <h2 style={{ fontSize: 'var(--step-2)' }}>{student.display_name}</h2>
      </div>

      {!student.consent ? (
        <>
          <p className="notice">{t('papp.revoked')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary" onClick={onReauthorize}>
              {t('papp.reauthorize')}
            </button>
            <ConfirmButton onConfirm={onUnlink}>{t('papp.unlink')}</ConfirmButton>
          </div>
        </>
      ) : (
        <>
          <dl className="child-stats">
            <div>
              <dt>{t('papp.sessions')}</dt>
              <dd>{sessions.length}</dd>
            </div>
            <div>
              <dt>{t('papp.accuracy')}</dt>
              <dd>{total ? pct(correct / total) : '—'}</dd>
            </div>
            <div>
              <dt>{t('papp.last')}</dt>
              <dd style={{ fontSize: 'var(--step-0)' }}>
                {last ? new Date(last.created_at).toLocaleDateString(lang === 'es' ? 'es-CL' : 'en-US') : '—'}
              </dd>
            </div>
          </dl>
          {ratings.length ? (
            <>
              <h3>{t('papp.mastery')}</h3>
              <MasteryBars
                data={ratings
                  .map((r) => ({ label: tk(`skill.${r.skill as SkillId}`), value: mastery(r) }))
                  .sort((a, b) => b.value - a.value)}
                threshold={MASTERY_THRESHOLD}
                format={pct}
              />
            </>
          ) : (
            <p className="app-lead">{t('papp.noPractice')}</p>
          )}
          <ConfirmButton onConfirm={onRevoke}>{t('papp.revoke')}</ConfirmButton>
        </>
      )}
    </article>
  );
}

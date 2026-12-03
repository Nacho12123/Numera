import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ClassDashboard } from '../../components/ClassDashboard';
import { rowsFromCloud } from '../../data/classroom';
import { GRADES, skillsForGrade } from '../../engine/skills';
import type { Grade } from '../../engine/types';
import { useI18n } from '../../i18n';
import { api, type ClassRow, type RatingDb, type SessionDb, type StudentDb } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { AVATARS, pinToIcons } from '../../lib/pictures';
import { siteUrl } from '../../lib/supabase';
import { ConfirmButton, Loading } from './common';

const studentUrl = () => `${siteUrl()}#/estudiante`;

/* ------------------------------------------------------------------ */
/* Mis cursos                                                          */
/* ------------------------------------------------------------------ */

export function TeacherHome() {
  const { t } = useI18n();
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.classes().then(setClasses).catch((e: Error) => setError(e.message));
  }, []);

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const c = await api.createClass(String(f.get('name')).trim(), Number(f.get('grade')) as Grade);
      navigate(`/app/docente/curso/${c.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section className="container app-page">
      <div className="app-head">
        <div>
          <h1>{t('tapp.title')}</h1>
          <p className="app-lead">
            {profile?.full_name}
            {profile?.school ? ` · ${profile.school}` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={() => signOut()}>
          {t('app.signOut')}
        </button>
      </div>
      <p className="app-lead" style={{ marginBottom: '1rem' }}>
        {t('tapp.lead')}
      </p>

      <form className="panel inline-form" onSubmit={create}>
        <label className="field">
          {t('tapp.className')}
          <input name="name" required maxLength={60} placeholder={t('tapp.classNamePh')} />
        </label>
        <label className="field" style={{ flex: '0 0 140px' }}>
          {t('tapp.grade')}
          <select name="grade" defaultValue={3}>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {t('practice.grade', { n: g })}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary" type="submit">
          {t('tapp.create')}
        </button>
      </form>

      {error && <p className="form-error">{t('app.error', { msg: error })}</p>}
      {classes === null ? (
        <p className="loading-text">{t('app.loading')}</p>
      ) : classes.length === 0 ? (
        <p className="empty-state" style={{ marginTop: '1.5rem' }}>
          {t('tapp.empty')}
        </p>
      ) : (
        <ul className="class-list">
          {classes.map((c) => (
            <li key={c.id}>
              <Link to={`/app/docente/curso/${c.id}`} className="class-card">
                <strong>{c.name}</strong>
                <span>{t('practice.grade', { n: c.grade })}</span>
                <span>
                  {t('tapp.code')}: <b>{c.code}</b>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Curso                                                               */
/* ------------------------------------------------------------------ */

interface ClassData {
  cls: ClassRow;
  students: StudentDb[];
  ratings: RatingDb[];
  sessions: SessionDb[];
}

function useClassData(id: string) {
  const [data, setData] = useState<ClassData | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    api
      .classDetail(id)
      .then((d) => setData(d))
      .catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(reload, [reload]);
  return { data, error, reload, setError };
}

export function ClassPage() {
  const { t, lang } = useI18n();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data, error, reload, setError } = useClassData(id);
  const [tab, setTab] = useState<'progress' | 'students'>('progress');
  const [avatar, setAvatar] = useState(0);
  const [newPin, setNewPin] = useState<{ name: string; pin: string } | null>(null);

  const skills = useMemo(() => (data ? skillsForGrade(data.cls.grade).map((s) => s.id) : []), [data]);
  const rows = useMemo(
    () => (data ? rowsFromCloud(data.students, data.ratings, data.sessions, skills) : []),
    [data, skills],
  );

  if (data === undefined) return error ? <p className="container form-error">{error}</p> : <Loading />;
  if (data === null) return <p className="container app-page">404</p>;

  const pending = data.students.filter((s) => !s.consent).length;

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const addStudent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get('name')).trim();
    await run(async () => {
      const res = await api.addStudent(data.cls.id, name, avatar);
      setNewPin({ name, pin: res.pin });
      form.reset();
      setAvatar((a) => (a + 1) % AVATARS.length);
    });
  };

  const printCards = async () => {
    const pins: Record<string, string> = {};
    for (const s of data.students.filter((x) => x.consent)) pins[s.id] = await api.resetPin(s.id);
    navigate(`/app/docente/curso/${id}/tarjetas`, { state: { pins } });
  };

  const fmtDate = (d: string) => new Date(d).toLocaleDateString(lang === 'es' ? 'es-CL' : 'en-US');

  return (
    <section className="container app-page">
      <div className="app-head no-print">
        <div>
          <Link to="/app/docente" className="link-btn">
            ← {t('tapp.title')}
          </Link>
          <h1>{data.cls.name}</h1>
          <p className="app-lead">{t('practice.grade', { n: data.cls.grade })}</p>
        </div>
      </div>

      <div className="code-box">
        <span className="code-chip" aria-label={t('cls.codeLabel')}>
          {data.cls.code}
        </span>
        <p>{t('cls.codeHint', { url: studentUrl() })}</p>
      </div>

      {pending > 0 && <p className="notice">{t('cls.pendingNote', { n: pending })}</p>}
      {error && <p className="form-error">{t('app.error', { msg: error })}</p>}

      <div className="tabs" role="tablist" style={{ margin: '1.5rem 0' }}>
        <button type="button" role="tab" aria-selected={tab === 'progress'} onClick={() => setTab('progress')}>
          {t('cls.tabProgress')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'students'} onClick={() => setTab('students')}>
          {t('cls.tabStudents')} ({data.students.length})
        </button>
      </div>

      {tab === 'progress' &&
        (data.sessions.length === 0 ? (
          <p className="empty-state">{t('cls.emptyProgress')}</p>
        ) : (
          <ClassDashboard rows={rows} skills={skills} />
        ))}

      {tab === 'students' && (
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <form className="panel" onSubmit={addStudent} style={{ display: 'grid', gap: '0.75rem' }}>
            <h2 style={{ fontSize: 'var(--step-1)' }}>{t('cls.addStudent')}</h2>
            <div className="inline-form">
              <label className="field">
                {t('cls.studentName')}
                <input name="name" required maxLength={40} placeholder={t('cls.studentNamePh')} autoComplete="off" />
              </label>
              <button className="btn btn-primary" type="submit">
                {t('cls.add')}
              </button>
            </div>
            <div className="field">
              {t('cls.avatar')}
              <div className="avatar-pick">
                {AVATARS.map((a, i) => (
                  <button key={a} type="button" aria-pressed={avatar === i} onClick={() => setAvatar(i)}>
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <small style={{ color: 'var(--muted)' }}>{t('cls.privacyTip')}</small>
          </form>

          {data.students.length === 0 ? (
            <p className="empty-state">{t('cls.emptyStudents')}</p>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <ConfirmButton className="btn btn-secondary" onConfirm={() => run(printCards)} confirmLabel={t('cls.printCardsConfirm')}>
                  🖨️ {t('cls.printCards')}
                </ConfirmButton>
                <Link className="btn btn-secondary" to={`/app/docente/curso/${id}/cartas`}>
                  ✉️ {t('cls.printLetters')}
                </Link>
              </div>
              <table className="roster">
                <thead>
                  <tr>
                    <th />
                    <th>{t('cls.studentName')}</th>
                    <th>{t('cls.consent')}</th>
                    <th>{t('cls.guardianCode')}</th>
                    <th>{t('cls.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.id}>
                      <td className="avatar" aria-hidden="true">
                        {AVATARS[s.avatar]}
                      </td>
                      <td>
                        <strong>{s.display_name}</strong>
                      </td>
                      <td>
                        {s.consent ? (
                          <span className="badge badge-ok" title={s.consent_at ? fmtDate(s.consent_at) : ''}>
                            ✓ {s.consent_method === 'paper' ? t('cls.consentPaper') : t('cls.consentOnline')}
                          </span>
                        ) : (
                          <span className="badge badge-pending">{t('cls.consentNone')}</span>
                        )}
                      </td>
                      <td>
                        <code>{s.guardian_code}</code>
                      </td>
                      <td className="actions-cell">
                        <div className="actions">
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() =>
                              run(async () => {
                                const pin = await api.resetPin(s.id);
                                setNewPin({ name: s.display_name, pin });
                              })
                            }
                          >
                            {t('cls.resetPin')}
                          </button>
                          {s.consent ? (
                            <ConfirmButton className="btn btn-ghost danger" onConfirm={() => run(() => api.setPaperConsent(s.id, false))}>
                              {t('cls.unmarkConsent')}
                            </ConfirmButton>
                          ) : (
                            <button type="button" className="btn btn-ghost" onClick={() => run(() => api.setPaperConsent(s.id, true))}>
                              {t('cls.markPaper')}
                            </button>
                          )}
                          <ConfirmButton onConfirm={() => run(() => api.deleteStudent(s.id))}>{t('app.delete')}</ConfirmButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <div>
            <ConfirmButton
              onConfirm={() =>
                api
                  .deleteClass(data.cls.id)
                  .then(() => navigate('/app/docente'))
                  .catch((e: Error) => setError(e.message))
              }
            >
              {t('cls.deleteClass')}
            </ConfirmButton>
          </div>
        </div>
      )}

      {newPin && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pin-title">
          <div className="app-card modal">
            <h2 id="pin-title">{t('cls.pinTitle', { name: newPin.name })}</h2>
            <p className="pin-icons" style={{ fontSize: '3rem' }}>
              {pinToIcons(newPin.pin).join(' ')}
            </p>
            <p className="app-lead">{t('cls.pinHint')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setNewPin(null)} autoFocus>
              {t('cls.done')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Impresión                                                           */
/* ------------------------------------------------------------------ */

export function PrintCards() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const location = useLocation();
  const pins = (location.state as { pins?: Record<string, string> } | null)?.pins;
  const { data } = useClassData(id);
  if (!data) return <Loading />;
  if (!pins) return <NavigateBack id={id} />;

  return (
    <section className="container app-page">
      <div className="no-print" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
        <Link to={`/app/docente/curso/${id}`} className="btn btn-ghost">
          ← {t('app.back')}
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          🖨️ {t('app.print')}
        </button>
      </div>
      <div className="cards">
        {data.students
          .filter((s) => pins[s.id])
          .map((s) => (
            <article key={s.id} className="print-card">
              <span>{t('card.title')} · Numera</span>
              <strong>
                {AVATARS[s.avatar]} {s.display_name}
              </strong>
              <span>
                {t('card.site')}: {studentUrl()}
              </span>
              <span>
                {t('card.code')}: <b>{data.cls.code}</b>
              </span>
              <span>{t('card.pin')}:</span>
              <span className="pin-icons">{pinToIcons(pins[s.id]).join(' ')}</span>
            </article>
          ))}
      </div>
    </section>
  );
}

function NavigateBack({ id }: { id: string }) {
  const navigate = useNavigate();
  useEffect(() => navigate(`/app/docente/curso/${id}`, { replace: true }), [id, navigate]);
  return null;
}

export function PrintLetters() {
  const { t } = useI18n();
  const { id = '' } = useParams();
  const { data } = useClassData(id);
  const { profile } = useAuth();
  if (!data) return <Loading />;
  const parentUrl = `${siteUrl()}#/acceso/apoderado`;

  return (
    <section className="container app-page">
      <div className="no-print" style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
        <Link to={`/app/docente/curso/${id}`} className="btn btn-ghost">
          ← {t('app.back')}
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          🖨️ {t('app.print')}
        </button>
      </div>
      {data.students
        .filter((s) => !s.consent)
        .map((s) => (
          <article key={s.id} className="letter">
            <h2>{t('letter.title')}</h2>
            <p>
              {profile?.school ? `${profile.school} · ` : ''}
              {profile?.full_name}
            </p>
            <p>{t('letter.body', { class: data.cls.name, name: s.display_name })}</p>
            <p>{t('letter.online', { url: parentUrl })}</p>
            <span className="code-chip">{s.guardian_code}</span>
            <p>{t('letter.paper')}</p>
            <p>☐ {t('letter.authorize')}</p>
            <p style={{ color: 'var(--muted)', fontSize: 'var(--step--1)' }}>{t('letter.data')}</p>
            <div className="sign-lines">
              <span>{t('letter.sign')}</span>
              <span>{t('letter.date')}</span>
            </div>
          </article>
        ))}
    </section>
  );
}

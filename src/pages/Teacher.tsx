import { useMemo, useState } from 'react';
import { LineChart, MasteryBars, seqColor } from '../components/Charts';
import { buildClassroom, CLASS_SKILLS, MASTERY_THRESHOLD, summarize, youRow, type StudentRow } from '../data/classroom';
import { useProgress } from '../engine/ProgressContext';
import type { SkillId } from '../engine/types';
import { useI18n } from '../i18n';
import './teacher.css';

type SortKey = 'name' | 'average' | 'sessions' | 'last' | SkillId;

export function Teacher() {
  const { t, tk, pct, lang } = useI18n();
  const { progress } = useProgress();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'average', dir: 1 });

  const classRows = useMemo(() => buildClassroom(), []);
  const you = useMemo(() => youRow(progress), [progress]);
  const rows = useMemo(() => (you ? [...classRows, { ...you, name: t('teacher.you') }] : classRows), [classRows, you, t]);
  const summary = useMemo(() => summarize(classRows), [classRows]);

  const sorted = useMemo(() => {
    const val = (r: StudentRow): number | string => {
      switch (sort.key) {
        case 'name':
          return r.name;
        case 'average':
          return r.average;
        case 'sessions':
          return r.sessions;
        case 'last':
          return r.lastDaysAgo ?? 999;
        default:
          return r.mastery[sort.key] ?? -1;
      }
    };
    return [...rows].sort((a, b) => {
      if (a.isYou) return -1;
      if (b.isYou) return 1;
      const va = val(a);
      const vb = val(b);
      return (typeof va === 'string' ? va.localeCompare(vb as string, lang) : va - (vb as number)) * sort.dir;
    });
  }, [rows, sort, lang]);

  const sortBy = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === 'name' ? 1 : -1 }));

  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none');

  const lastLabel = (d: number | null) =>
    d === null ? t('teacher.never') : d === 0 ? t('teacher.today') : t('teacher.daysAgo', { n: d });

  const SortHeader = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th scope="col" aria-sort={ariaSort(k)} className={className}>
      <button type="button" onClick={() => sortBy(k)} aria-label={t('teacher.sort', { col: String(children) })}>
        {children}
        <span aria-hidden="true" className="sort-arrow">
          {sort.key === k ? (sort.dir === 1 ? '▲' : '▼') : ''}
        </span>
      </button>
    </th>
  );

  return (
    <section className="container page teacher">
      <div className="page-head">
        <h1>{t('teacher.title')}</h1>
        <p>
          <strong>{t('teacher.class')}.</strong> {t('teacher.lead')}
        </p>
      </div>

      <dl className="kpis">
        <div>
          <dt>{t('teacher.kpi.active')}</dt>
          <dd>
            {summary.active}
            <small>/{summary.total}</small>
          </dd>
        </div>
        <div>
          <dt>{t('teacher.kpi.accuracy')}</dt>
          <dd>{pct(summary.accuracy)}</dd>
        </div>
        <div>
          <dt>{t('teacher.kpi.minutes')}</dt>
          <dd>{summary.minutes.toLocaleString(lang === 'es' ? 'es-CL' : 'en-US')}</dd>
        </div>
        <div className="kpi-alert">
          <dt>{t('teacher.kpi.support')}</dt>
          <dd>{summary.needSupport.length}</dd>
        </div>
      </dl>

      <div className="teacher-grid">
        <figure className="panel">
          <figcaption>
            <h2>{t('teacher.mastery')}</h2>
            <p>{t('teacher.masteryHint')}</p>
          </figcaption>
          <MasteryBars
            data={summary.skillAverages.map((s) => ({ label: tk(`skill.${s.skill}`), value: s.value }))}
            threshold={MASTERY_THRESHOLD}
            format={pct}
          />
        </figure>

        <figure className="panel">
          <figcaption>
            <h2>{t('teacher.activity')}</h2>
            <p>{t('teacher.activityHint')}</p>
          </figcaption>
          <LineChart
            values={summary.weeklySessions}
            labels={summary.weeklySessions.map((_, i) => t('teacher.week', { n: i + 1 }))}
            format={(v) => String(Math.round(v))}
          />
        </figure>

        <section className="panel alerts" aria-labelledby="alerts-title">
          <h2 id="alerts-title">
            <span className="alert-icon" aria-hidden="true">
              !
            </span>
            {t('teacher.alerts')}
          </h2>
          {summary.needSupport.length === 0 ? (
            <p>{t('teacher.alertsEmpty')}</p>
          ) : (
            <ul>
              {summary.needSupport.map(({ row, skill, value }) => (
                <li key={row.id}>
                  <strong>{row.name}</strong>
                  <span>{t('teacher.alertReason', { skill: tk(`skill.${skill}`), pct: pct(value) })}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="panel table-panel" aria-labelledby="table-title">
        <h2 id="table-title">{t('teacher.table')}</h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="table-title">
          <table className="students">
            <thead>
              <tr>
                <SortHeader k="name" className="col-name">
                  {t('teacher.student')}
                </SortHeader>
                <SortHeader k="average">{t('teacher.avg')}</SortHeader>
                {CLASS_SKILLS.map((s) => (
                  <SortHeader key={s} k={s} className="col-skill">
                    {tk(`skill.${s}`)}
                  </SortHeader>
                ))}
                <SortHeader k="sessions">{t('teacher.sessions')}</SortHeader>
                <SortHeader k="last">{t('teacher.last')}</SortHeader>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id} className={r.isYou ? 'is-you' : ''}>
                  <th scope="row" className="col-name">
                    {r.name}
                  </th>
                  <td className="num strong">{pct(r.average)}</td>
                  {CLASS_SKILLS.map((s) => {
                    const v = r.mastery[s];
                    if (v === undefined) return <td key={s} className="heat empty">—</td>;
                    const c = seqColor(v);
                    return (
                      <td key={s} className="heat" style={{ background: c.bg, color: c.fg }}>
                        {pct(v)}
                      </td>
                    );
                  })}
                  <td className="num">{r.sessions}</td>
                  <td className={`num${r.lastDaysAgo !== null && r.lastDaysAgo > 7 ? ' stale' : ''}`}>{lastLabel(r.lastDaysAgo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

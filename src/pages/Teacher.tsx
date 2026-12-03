import { useMemo } from 'react';
import { ClassDashboard } from '../components/ClassDashboard';
import { buildClassroom, CLASS_SKILLS, youRow } from '../data/classroom';
import { useProgress } from '../engine/ProgressContext';
import { useI18n } from '../i18n';

/** Panel docente de la demo: curso simulado + el progreso local del visitante. */
export function Teacher() {
  const { t } = useI18n();
  const { progress } = useProgress();
  const classRows = useMemo(() => buildClassroom(), []);
  const you = useMemo(() => youRow(progress), [progress]);
  const rows = useMemo(() => (you ? [...classRows, { ...you, name: t('teacher.you') }] : classRows), [classRows, you, t]);

  return (
    <section className="container page">
      <div className="page-head">
        <h1>{t('teacher.title')}</h1>
        <p>
          <strong>{t('teacher.class')}.</strong> {t('teacher.lead')}
        </p>
      </div>
      <ClassDashboard rows={rows} skills={CLASS_SKILLS} />
    </section>
  );
}

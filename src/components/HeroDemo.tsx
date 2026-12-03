import { useCallback, useState } from 'react';
import { chooseLevel, chooseSkill, emptyRating, updateRating } from '../engine/adaptive';
import { generateQuestion } from '../engine/generators';
import type { Question, SkillId, SkillRating } from '../engine/types';
import { useI18n } from '../i18n';
import { QuestionCard } from './QuestionCard';

const DEMO_SKILLS: SkillId[] = ['add20', 'sub20', 'count', 'compare', 'add100'];

/** Ejercicio en vivo de la portada: el mismo motor adaptativo, en miniatura. */
export function HeroDemo() {
  const { t } = useI18n();
  const [rating, setRating] = useState<SkillRating>(emptyRating);
  const [question, setQuestion] = useState<Question>(() => generateQuestion('add20', chooseLevel(emptyRating())));
  const [selected, setSelected] = useState<string | null>(null);

  const level = question.level;

  const answer = useCallback(
    (choice: string) => {
      if (selected) return;
      setSelected(choice);
      setRating((r) => updateRating(r, question.level, choice === question.answer));
    },
    [question, selected],
  );

  const next = () => {
    const skill = chooseSkill(DEMO_SKILLS, {}, question.skill);
    setQuestion(generateQuestion(skill, chooseLevel(rating)));
    setSelected(null);
  };

  const correct = selected === question.answer;

  return (
    <div className="hero-demo" aria-live="polite">
      <div className="hero-demo-top">
        <span className="hero-demo-title">{t('hero.tryTitle')}</span>
        <span className="level-meter" aria-label={t('hero.level', { n: level })}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n <= level ? 'on' : ''} />
          ))}
        </span>
      </div>
      <QuestionCard question={question} selected={selected} onAnswer={answer} compact />
      <div className="hero-demo-foot">
        {selected ? (
          <>
            <span className={correct ? 'fb-ok' : 'fb-no'}>
              {correct ? t('session.correct') : t('session.wrong', { answer: question.answer })}
            </span>
            <button type="button" className="btn btn-primary" onClick={next}>
              {t('hero.next')}
            </button>
          </>
        ) : (
          <span className="hero-demo-hint">{t('hero.tryHint')}</span>
        )}
      </div>
    </div>
  );
}

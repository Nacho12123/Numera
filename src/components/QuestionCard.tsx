import { useEffect, useRef } from 'react';
import type { Question } from '../engine/types';
import { useI18n } from '../i18n';
import { Visual } from './Visual';
import './question.css';

interface Props {
  question: Question;
  selected: string | null;
  onAnswer: (choice: string) => void;
  compact?: boolean;
}

export function QuestionCard({ question, selected, onAnswer, compact }: Props) {
  const { tk } = useI18n();
  const answered = selected !== null;
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Al cambiar de pregunta, el foco vuelve al enunciado (lectores de pantalla y teclado)
  useEffect(() => {
    if (!compact) headingRef.current?.focus();
  }, [question.id, compact]);

  // Atajos de teclado 1–4 para responder
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      if (answered) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < question.choices.length) onAnswer(question.choices[i]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answered, compact, onAnswer, question.choices]);

  const label = (c: string) => (question.choiceKind === 'shape' ? tk(`shape.${c}`) : c);

  return (
    <div className={`qcard${compact ? ' qcard-compact' : ''}`}>
      <h2 ref={headingRef} tabIndex={-1} className="qcard-prompt">
        {tk(question.prompt.key, question.prompt.params)}
      </h2>
      {question.expression && <p className="qcard-expression">{question.expression}</p>}
      {question.visual && (
        <div className="qcard-visual">
          <Visual visual={question.visual} />
        </div>
      )}
      <div className="qcard-choices" role="group" aria-label={tk(question.prompt.key, question.prompt.params)}>
        {question.choices.map((c, i) => {
          const isAnswer = c === question.answer;
          const state = !answered ? '' : isAnswer ? ' is-correct' : c === selected ? ' is-wrong' : ' is-dim';
          return (
            <button
              key={c}
              type="button"
              className={`choice${state}`}
              onClick={() => onAnswer(c)}
              disabled={answered}
              aria-pressed={c === selected}
            >
              {!compact && <span className="choice-key" aria-hidden="true">{i + 1}</span>}
              <span className="choice-label">{label(c)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

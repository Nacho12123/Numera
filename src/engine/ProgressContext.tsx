import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { clearProgress, emptyProgress, loadProgress, saveProgress } from './storage';
import type { Progress } from './types';

interface ProgressCtx {
  progress: Progress;
  update: (fn: (p: Progress) => Progress) => void;
  reset: () => void;
}

const Ctx = createContext<ProgressCtx | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(loadProgress);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((prev) => {
      const next = fn(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    clearProgress();
    setProgress(emptyProgress());
  }, []);

  return <Ctx.Provider value={{ progress, update, reset }}>{children}</Ctx.Provider>;
}

export function useProgress() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useProgress debe usarse dentro de ProgressProvider');
  return ctx;
}

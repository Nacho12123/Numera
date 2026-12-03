import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { clearProgress, emptyProgress, loadProgress, saveProgress } from './storage';
import type { Progress } from './types';

export interface ProgressCtx {
  progress: Progress;
  update: (fn: (p: Progress) => Progress) => void;
  /** Solo en la demo local */
  reset?: () => void;
  /** Ruta base de la práctica: /practicar (demo) o /app/estudiante (producción) */
  basePath: string;
  /** true cuando el progreso se guarda en la nube */
  cloud: boolean;
  /** Nivel con el que parte la práctica (el del curso del estudiante) */
  defaultGrade?: 1 | 2 | 3 | 4;
  /** Error al guardar en la nube, para avisar al estudiante */
  saveError?: string | null;
}

export const ProgressContext = createContext<ProgressCtx | null>(null);

/** Progreso de la demo: vive en el navegador (localStorage). */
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

  return (
    <ProgressContext.Provider value={{ progress, update, reset, basePath: '/practicar', cloud: false }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress debe usarse dentro de un proveedor de progreso');
  return ctx;
}

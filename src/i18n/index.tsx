import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en } from './en';
import { es, type TKey } from './es';

export type Lang = 'es' | 'en';
const DICTS = { es, en } as const;
const KEY = 'saintbit-mate:lang';

type Params = Record<string, string | number>;

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TKey, params?: Params) => string;
  /** Para claves que vienen de datos (p. ej. preguntas generadas). */
  tk: (key: string, params?: Params) => string;
  pct: (value: number) => string;
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'es' || saved === 'en') return saved;
  } catch {
    /* sin almacenamiento */
  }
  return 'es';
}

const interpolate = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? `{${k}}`)) : text;

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang] as Record<string, string>;
    const tk = (key: string, params?: Params) => interpolate(dict[key] ?? key, params);
    const fmt = new Intl.NumberFormat(lang === 'es' ? 'es-CL' : 'en-US', { style: 'percent', maximumFractionDigits: 0 });
    return { lang, setLang, t: tk, tk, pct: (v) => fmt.format(v) };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n debe usarse dentro de I18nProvider');
  return ctx;
}

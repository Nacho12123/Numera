import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type CurrentStudent, type Profile, type Role } from './api';
import { siteUrl, supabase } from './supabase';

interface AuthState {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  student: CurrentStudent | null;
  /** true cuando se entró desde el enlace de "recuperar contraseña" */
  recovery: boolean;
  updatePassword: (password: string) => Promise<void>;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (role: Role, email: string, password: string, fullName: string, school: string) => Promise<{ needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [student, setStudent] = useState<CurrentStudent | null>(null);
  const [recovery, setRecovery] = useState(false);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setProfile(null);
      setStudent(null);
    } else if (s.user.is_anonymous) {
      setProfile(null);
      setStudent(await api.currentStudent().catch(() => null));
    } else {
      setStudent(null);
      setProfile(await api.profile(s.user.id).catch(() => null));
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      // Se difiere para no llamar a Supabase dentro del callback (recomendación de supabase-js)
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') setTimeout(() => load(s), 0);
      else setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, [load]);

  const value: AuthState = {
    ready,
    session,
    profile,
    student,
    recovery,
    updatePassword: async (password) => {
      const { error } = await supabase!.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      setRecovery(false);
    },
    refresh: async () => {
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      await load(data.session);
    },
    signIn: async (email, password) => {
      const { error } = await supabase!.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },
    signUp: async (role, email, password, fullName, school) => {
      const { data, error } = await supabase!.auth.signUp({
        email,
        password,
        options: { data: { role, full_name: fullName, school }, emailRedirectTo: siteUrl() },
      });
      if (error) throw new Error(error.message);
      return { needsConfirmation: !data.session };
    },
    resetPassword: async (email) => {
      const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() });
      if (error) throw new Error(error.message);
    },
    signOut: async () => {
      if (session?.user.is_anonymous) await api.studentLogout();
      else await supabase?.auth.signOut();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}

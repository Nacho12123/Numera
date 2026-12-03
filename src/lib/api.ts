import type { Grade, SessionRecord, SkillId, SkillRating } from '../engine/types';
import { requireClient } from './supabase';

/* ---------- Tipos de la base de datos ---------- */

export type Role = 'teacher' | 'parent';

export interface Profile {
  id: string;
  role: Role;
  full_name: string;
  school: string;
}

export interface ClassRow {
  id: string;
  name: string;
  grade: Grade;
  code: string;
  created_at: string;
}

export interface StudentDb {
  id: string;
  class_id: string;
  display_name: string;
  avatar: number;
  guardian_code: string;
  consent: boolean;
  consent_method: 'online' | 'paper' | null;
  consent_at: string | null;
  created_at: string;
}

export interface RatingDb {
  student_id: string;
  skill: SkillId;
  theta: number;
  attempts: number;
  correct: number;
  last_practiced: string | null;
}

export interface SessionDb {
  student_id: string;
  grade: Grade;
  correct: number;
  total: number;
  points: number;
  seconds: number;
  skills: SkillId[];
  created_at: string;
}

export interface RosterEntry {
  class_id: string;
  class_name: string;
  grade: Grade;
  student_id: string;
  display_name: string;
  avatar: number;
}

export interface CurrentStudent {
  id: string;
  display_name: string;
  avatar: number;
  grade: Grade;
  class_name: string;
}

/** Convierte cualquier error de Supabase en una excepción con mensaje legible por código. */
function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/* ---------- Docente ---------- */

export const api = {
  async profile(userId: string) {
    return check(await requireClient().from('profiles').select('id, role, full_name, school').eq('id', userId).maybeSingle()) as Profile | null;
  },

  async classes() {
    return check(await requireClient().from('classes').select('id, name, grade, code, created_at').order('created_at')) as ClassRow[];
  },

  async createClass(name: string, grade: Grade) {
    return check(await requireClient().from('classes').insert({ name, grade }).select('id, name, grade, code, created_at').single()) as ClassRow;
  },

  async deleteClass(id: string) {
    check(await requireClient().from('classes').delete().eq('id', id));
  },

  async classDetail(id: string) {
    const db = requireClient();
    const cls = check(await db.from('classes').select('id, name, grade, code, created_at').eq('id', id).maybeSingle()) as ClassRow | null;
    if (!cls) return null;
    const students = check(
      await db
        .from('students')
        .select('id, class_id, display_name, avatar, guardian_code, consent, consent_method, consent_at, created_at')
        .eq('class_id', id)
        .order('display_name'),
    ) as StudentDb[];
    const ids = students.map((s) => s.id);
    const since = new Date(Date.now() - 8 * 7 * 864e5).toISOString();
    const [ratings, sessions] = ids.length
      ? await Promise.all([
          db.from('skill_ratings').select('student_id, skill, theta, attempts, correct, last_practiced').in('student_id', ids),
          db
            .from('practice_sessions')
            .select('student_id, grade, correct, total, points, seconds, skills, created_at')
            .in('student_id', ids)
            .gte('created_at', since),
        ])
      : [{ data: [], error: null }, { data: [], error: null }];
    return {
      cls,
      students,
      ratings: check(ratings) as RatingDb[],
      sessions: check(sessions) as SessionDb[],
    };
  },

  async addStudent(classId: string, name: string, avatar: number) {
    const rows = check(await requireClient().rpc('add_student', { p_class: classId, p_name: name, p_avatar: avatar })) as { id: string; pin: string }[];
    return rows[0];
  },

  async renameStudent(id: string, name: string, avatar: number) {
    check(await requireClient().from('students').update({ display_name: name, avatar }).eq('id', id));
  },

  async deleteStudent(id: string) {
    check(await requireClient().from('students').delete().eq('id', id));
  },

  async resetPin(id: string) {
    return check(await requireClient().rpc('reset_student_pin', { p_student: id })) as string;
  },

  async setPaperConsent(id: string, value: boolean) {
    check(await requireClient().rpc('set_paper_consent', { p_student: id, p_value: value }));
  },

  /* ---------- Estudiante ---------- */

  async roster(code: string) {
    return check(await requireClient().rpc('class_roster', { p_code: code })) as RosterEntry[];
  },

  async studentLogin(code: string, studentId: string, pin: string) {
    const db = requireClient();
    const { data } = await db.auth.getSession();
    // Los niños usan una sesión anónima de Supabase que luego se vincula a su ficha
    if (!data.session || !data.session.user.is_anonymous) {
      if (data.session) await db.auth.signOut();
      check(await db.auth.signInAnonymously());
    }
    return check(await db.rpc('student_login', { p_code: code, p_student: studentId, p_pin: pin })) as {
      ok: boolean;
      error?: 'not_found' | 'consent_required' | 'locked' | 'wrong_pin' | 'adult_session' | 'no_session';
      grade?: Grade;
    };
  },

  async currentStudent() {
    const rows = check(await requireClient().rpc('current_student')) as CurrentStudent[];
    return rows[0] ?? null;
  },

  async studentProgress(studentId: string) {
    const db = requireClient();
    const [ratings, sessions, medals] = await Promise.all([
      db.from('skill_ratings').select('student_id, skill, theta, attempts, correct, last_practiced').eq('student_id', studentId),
      db
        .from('practice_sessions')
        .select('student_id, grade, correct, total, points, seconds, skills, created_at')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
        .limit(200),
      db.from('student_medals').select('medal').eq('student_id', studentId),
    ]);
    return {
      ratings: check(ratings) as RatingDb[],
      sessions: (check(sessions) as SessionDb[]).reverse(),
      medals: (check(medals) as { medal: string }[]).map((m) => m.medal),
    };
  },

  async recordSession(session: SessionRecord, ratings: { skill: SkillId; rating: SkillRating }[], medals: string[]) {
    check(
      await requireClient().rpc('record_session', {
        p_session: session,
        p_ratings: ratings.map(({ skill, rating }) => ({ skill, theta: rating.theta, attempts: rating.attempts, correct: rating.correct })),
        p_medals: medals,
      }),
    );
  },

  async studentLogout() {
    const db = requireClient();
    await db.rpc('student_logout');
    await db.auth.signOut();
  },

  /* ---------- Apoderado ---------- */

  async linkGuardian(code: string) {
    return check(await requireClient().rpc('link_guardian', { p_code: code, p_consent: true })) as {
      ok: boolean;
      error?: 'not_parent' | 'consent_required' | 'not_found';
    };
  },

  async children() {
    const db = requireClient();
    const { data: auth } = await db.auth.getUser();
    const links = check(await db.from('guardian_links').select('student_id').eq('parent_id', auth.user!.id)) as { student_id: string }[];
    if (!links.length) return [];
    const ids = links.map((l) => l.student_id);
    const students = check(
      await db.from('students').select('id, class_id, display_name, avatar, guardian_code, consent, consent_method, consent_at, created_at').in('id', ids),
    ) as StudentDb[];
    return students;
  },

  async revokeConsent(studentId: string) {
    check(await requireClient().rpc('revoke_consent', { p_student: studentId }));
  },

  async unlinkGuardian(studentId: string) {
    check(await requireClient().rpc('unlink_guardian', { p_student: studentId }));
  },
};

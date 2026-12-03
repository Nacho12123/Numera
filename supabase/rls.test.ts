/**
 * Pruebas de seguridad del esquema de Supabase con PGlite (PostgreSQL en WebAssembly).
 * Se emula lo mínimo de Supabase: esquema auth, auth.uid() y los roles anon/authenticated.
 */
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';

const MIGRATION = readFileSync(new URL('./migrations/0001_numera.sql', import.meta.url), 'utf8');

const T1 = '11111111-1111-1111-1111-111111111111';
const T2 = '22222222-2222-2222-2222-222222222222';
const P1 = '33333333-3333-3333-3333-333333333333';
const A1 = '44444444-4444-4444-4444-444444444444'; // sesión anónima de un niño
const A2 = '55555555-5555-5555-5555-555555555555'; // otra sesión anónima

let db: PGlite;

/** Ejecuta una consulta como un usuario autenticado (o anónimo de Supabase). */
async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? '']);
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    const res = await tx.query<T>(sql, params);
    return res.rows;
  });
}

const fails = async (p: Promise<unknown>) => {
  await expect(p).rejects.toThrow();
};

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create schema extensions;
    create table auth.users (
      id uuid primary key,
      email text,
      is_anonymous boolean not null default false,
      raw_user_meta_data jsonb not null default '{}'
    );
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth, extensions to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  await db.exec(MIGRATION);
  await db.exec(`grant execute on all functions in schema extensions to anon, authenticated;`);
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
    ($1, 't1@x.cl', '{"role":"teacher","full_name":"Profe Uno","school":"Escuela A"}'),
    ($2, 't2@x.cl', '{"role":"teacher","full_name":"Profe Dos"}'),
    ($3, 'p1@x.cl', '{"role":"parent","full_name":"Apoderada"}')`, [T1, T2, P1]);
  await db.query(`insert into auth.users (id, is_anonymous, raw_user_meta_data) values ($1, true, '{"role":"teacher"}'), ($2, true, '{}')`, [A1, A2]);
}, 60_000);

describe('esquema y seguridad (RLS)', () => {
  let classId = '';
  let code = '';
  let studentId = '';
  let pin = '';
  let guardianCode = '';

  it('crea perfiles solo para docentes y apoderados, nunca para sesiones anónimas', async () => {
    const rows = await db.query<{ id: string; role: string }>('select id, role from public.profiles order by role, id');
    expect(rows.rows.map((r) => r.role).sort()).toEqual(['parent', 'teacher', 'teacher']);
    expect(rows.rows.find((r) => r.id === A1)).toBeUndefined();
  });

  it('el docente crea un curso y un estudiante con clave de dibujos', async () => {
    const [c] = await as<{ id: string; code: string }>(T1, `insert into public.classes (name, grade) values ('3° A', 3) returning id, code`);
    classId = c.id;
    code = c.code;
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const [s] = await as<{ id: string; pin: string }>(T1, 'select * from public.add_student($1, $2)', [classId, 'Sofía E.']);
    studentId = s.id;
    pin = s.pin;
    expect(pin).toMatch(/^[0-8]-[0-8]-[0-8]$/);
    const [g] = await as<{ guardian_code: string }>(T1, 'select guardian_code from public.students where id = $1', [studentId]);
    guardianCode = g.guardian_code;
  });

  it('nadie puede leer las claves', async () => {
    await fails(as(T1, 'select pin_hash from public.student_secrets'));
    await fails(as(A1, 'select * from public.student_sessions'));
  });

  it('otro docente no ve ni modifica el curso ajeno', async () => {
    expect(await as(T2, 'select * from public.classes')).toHaveLength(0);
    expect(await as(T2, 'select * from public.students')).toHaveLength(0);
    await fails(as(T2, 'select * from public.add_student($1, $2)', [classId, 'Intruso']));
    await as(T2, `update public.students set display_name = 'X' where id = $1`, [studentId]);
    const [s] = await as<{ display_name: string }>(T1, 'select display_name from public.students where id = $1', [studentId]);
    expect(s.display_name).toBe('Sofía E.');
  });

  it('un apoderado o una sesión anónima no pueden crear cursos', async () => {
    await fails(as(P1, `insert into public.classes (name, grade) values ('Falso', 1)`));
    await fails(as(A1, `insert into public.classes (name, grade) values ('Falso', 1)`));
  });

  it('sin consentimiento, el estudiante no aparece ni puede entrar', async () => {
    expect(await as(null, 'select * from public.class_roster($1)', [code])).toHaveLength(0);
    const [r] = await as<{ student_login: { error: string } }>(A1, 'select public.student_login($1, $2, $3)', [code, studentId, pin]);
    expect(r.student_login.error).toBe('consent_required');
  });

  it('el apoderado se vincula con el código y da su consentimiento', async () => {
    const [bad] = await as<{ link_guardian: { error: string } }>(P1, 'select public.link_guardian($1, false)', [guardianCode]);
    expect(bad.link_guardian.error).toBe('consent_required');
    const [ok] = await as<{ link_guardian: { ok: boolean } }>(P1, 'select public.link_guardian($1, true)', [guardianCode.toLowerCase()]);
    expect(ok.link_guardian.ok).toBe(true);
    const [s] = await as<{ consent: boolean; consent_method: string }>(P1, 'select consent, consent_method from public.students where id = $1', [studentId]);
    expect(s).toMatchObject({ consent: true, consent_method: 'online' });
  });

  it('un docente no puede vincularse como apoderado', async () => {
    const [r] = await as<{ link_guardian: { error: string } }>(T2, 'select public.link_guardian($1, true)', [guardianCode]);
    expect(r.link_guardian.error).toBe('not_parent');
  });

  it('el estudiante aparece en el curso y la clave incorrecta bloquea tras 5 intentos', async () => {
    const roster = await as<{ display_name: string; grade: number }>(null, 'select * from public.class_roster($1)', [code.toLowerCase()]);
    expect(roster).toHaveLength(1);
    expect(roster[0].grade).toBe(3);
    const wrong = pin === '0-0-0' ? '1-1-1' : '0-0-0';
    for (let i = 0; i < 5; i++) {
      const [r] = await as<{ student_login: { error: string } }>(A1, 'select public.student_login($1, $2, $3)', [code, studentId, wrong]);
      expect(r.student_login.error).toBe('wrong_pin');
    }
    const [locked] = await as<{ student_login: { error: string } }>(A1, 'select public.student_login($1, $2, $3)', [code, studentId, pin]);
    expect(locked.student_login.error).toBe('locked');
  });

  it('el docente restablece la clave y el estudiante entra', async () => {
    const [r] = await as<{ reset_student_pin: string }>(T1, 'select public.reset_student_pin($1)', [studentId]);
    pin = r.reset_student_pin;
    const [ok] = await as<{ student_login: { ok: boolean; grade: number } }>(A1, 'select public.student_login($1, $2, $3)', [code, studentId, pin]);
    expect(ok.student_login).toMatchObject({ ok: true, grade: 3 });
    const [me] = await as<{ display_name: string }>(A1, 'select * from public.current_student()');
    expect(me.display_name).toBe('Sofía E.');
  });

  it('el estudiante guarda una sesión y solo ve sus propios datos', async () => {
    await as(A1, 'select public.record_session($1, $2, $3)', [
      JSON.stringify({ grade: 3, correct: 8, total: 10, points: 150, seconds: 240, skills: ['times', 'division'] }),
      JSON.stringify([{ skill: 'times', theta: 9, attempts: 6, correct: 5 }, { skill: 'division', theta: -0.2, attempts: 4, correct: 3 }]),
      ['first'],
    ]);
    const ratings = await as<{ skill: string; theta: number }>(A1, 'select skill, theta from public.skill_ratings order by skill');
    expect(ratings).toHaveLength(2);
    expect(ratings.find((r) => r.skill === 'times')!.theta).toBe(4); // valor fuera de rango recortado
    expect(await as(A1, 'select * from public.students')).toHaveLength(1);
    expect(await as(A2, 'select * from public.skill_ratings')).toHaveLength(0);
  });

  it('el estudiante no puede escribir directamente ni cambiar el consentimiento', async () => {
    await fails(as(A1, `insert into public.practice_sessions (student_id, grade, correct, total, points, seconds) values ($1, 3, 10, 10, 9999, 1)`, [studentId]));
    await fails(as(A1, 'update public.students set consent = false'));
    await fails(as(A1, `select public.record_session('{"grade":3,"correct":99,"total":10,"points":1,"seconds":1}', '[]', '{}')`));
  });

  it('docente y apoderado ven el progreso; otro docente no', async () => {
    expect(await as(T1, 'select * from public.practice_sessions')).toHaveLength(1);
    expect(await as(P1, 'select * from public.practice_sessions')).toHaveLength(1);
    expect(await as(T2, 'select * from public.practice_sessions')).toHaveLength(0);
    expect(await as(P1, 'select * from public.student_medals')).toHaveLength(1);
  });

  it('un usuario no puede cambiarse el rol', async () => {
    await fails(as(P1, `update public.profiles set role = 'teacher' where id = $1`, [P1]));
  });

  it('retirar el consentimiento borra el progreso y cierra la sesión del estudiante', async () => {
    await as(P1, 'select public.revoke_consent($1)', [studentId]);
    expect(await as(T1, 'select * from public.practice_sessions')).toHaveLength(0);
    expect(await as(T1, 'select * from public.skill_ratings')).toHaveLength(0);
    expect(await as(A1, 'select * from public.current_student()')).toHaveLength(0);
    await fails(as(A1, `select public.record_session('{"grade":3,"correct":1,"total":10,"points":1,"seconds":1}', '[]', '{}')`));
  });

  it('borrar un curso borra a sus estudiantes en cascada', async () => {
    await as(T1, 'delete from public.classes where id = $1', [classId]);
    const rows = await db.query('select count(*)::int as n from public.students');
    expect((rows.rows[0] as { n: number }).n).toBe(0);
  });
});

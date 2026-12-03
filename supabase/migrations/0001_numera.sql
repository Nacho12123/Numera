-- =====================================================================
-- Numera — esquema de producción para Supabase (PostgreSQL)
--
-- Modelo de seguridad:
--   * Docentes y apoderados inician sesión con correo (Supabase Auth).
--   * Estudiantes NO tienen correo: abren una sesión anónima de Supabase y
--     la vinculan a su ficha con código de curso + clave de 3 dibujos
--     (función student_login). Las claves se guardan con bcrypt en una
--     tabla sin acceso directo, y hay bloqueo tras 5 intentos fallidos.
--   * Toda tabla tiene Row Level Security. Las escrituras sensibles pasan
--     por funciones SECURITY DEFINER que validan permisos y datos.
--   * Sin consentimiento del apoderado no se guarda progreso.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------

-- Código legible sin caracteres ambiguos (sin 0/O, 1/I/L)
create or replace function public.new_code(len int)
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', (get_byte(extensions.gen_random_bytes(1), 0) % 31) + 1, 1), '')
  from generate_series(1, len);
$$;

-- Clave de dibujos: 3 posiciones de 0 a 8, p. ej. '4-0-7'
create or replace function public.new_picture_pin()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select string_agg((get_byte(extensions.gen_random_bytes(1), 0) % 9)::text, '-')
  from generate_series(1, 3);
$$;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('teacher', 'parent')),
  full_name text not null default '' check (char_length(full_name) <= 80),
  school text not null default '' check (char_length(school) <= 120),
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  grade smallint not null check (grade between 1 and 4),
  code text not null unique default public.new_code(6),
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes (teacher_id);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar smallint not null default 0 check (avatar between 0 and 8),
  guardian_code text not null unique default public.new_code(8),
  consent boolean not null default false,
  consent_method text check (consent_method in ('online', 'paper')),
  consent_at timestamptz,
  created_at timestamptz not null default now()
);
create index students_class_idx on public.students (class_id);

-- Secretos de acceso: sin políticas, solo accesible desde funciones
create table public.student_secrets (
  student_id uuid primary key references public.students (id) on delete cascade,
  pin_hash text not null,
  failed_attempts smallint not null default 0,
  locked_until timestamptz
);

-- Sesión anónima de Supabase ↔ estudiante
create table public.student_sessions (
  auth_uid uuid primary key references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index student_sessions_student_idx on public.student_sessions (student_id);

create table public.skill_ratings (
  student_id uuid not null references public.students (id) on delete cascade,
  skill text not null check (skill in (
    'count', 'add20', 'sub20', 'compare', 'shapes',
    'placeValue', 'add100', 'sub100', 'patterns',
    'times', 'division', 'fractions', 'perimeter',
    'mult2x1', 'remainder', 'equivalent', 'area')),
  theta real not null check (theta between -4 and 4),
  attempts int not null default 0 check (attempts >= 0),
  correct int not null default 0 check (correct >= 0),
  last_practiced timestamptz,
  primary key (student_id, skill)
);

create table public.practice_sessions (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  grade smallint not null check (grade between 1 and 4),
  correct smallint not null check (correct between 0 and 50),
  total smallint not null check (total between 1 and 50),
  points int not null check (points between 0 and 5000),
  seconds int not null check (seconds between 0 and 7200),
  skills text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index practice_sessions_student_idx on public.practice_sessions (student_id, created_at desc);

create table public.student_medals (
  student_id uuid not null references public.students (id) on delete cascade,
  medal text not null check (medal in ('first', 'streak5', 'streak10', 'perfect', 'master', 'explorer', 'dedicated')),
  earned_at timestamptz not null default now(),
  primary key (student_id, medal)
);

create table public.guardian_links (
  parent_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id)
);
create index guardian_links_student_idx on public.guardian_links (student_id);

-- ---------------------------------------------------------------------
-- Perfil automático al registrarse (docente o apoderado)
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(new.is_anonymous, false) = false
     and new.raw_user_meta_data ->> 'role' in ('teacher', 'parent') then
    insert into public.profiles (id, role, full_name, school)
    values (
      new.id,
      new.raw_user_meta_data ->> 'role',
      left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
      left(coalesce(new.raw_user_meta_data ->> 'school', ''), 120)
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Funciones de permisos (usadas por las políticas)
-- ---------------------------------------------------------------------

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'teacher');
$$;

create or replace function public.is_parent()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'parent');
$$;

create or replace function public.teaches_class(p_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where id = p_class and teacher_id = auth.uid());
$$;

create or replace function public.teaches_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from students s join classes c on c.id = s.class_id
    where s.id = p_student and c.teacher_id = auth.uid()
  );
$$;

create or replace function public.guards_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from guardian_links where student_id = p_student and parent_id = auth.uid());
$$;

create or replace function public.current_student_id()
returns uuid language sql stable security definer set search_path = public as $$
  select student_id from student_sessions where auth_uid = auth.uid();
$$;

create or replace function public.can_view_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.teaches_student(p_student)
      or public.guards_student(p_student)
      or p_student = public.current_student_id();
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.student_secrets enable row level security;
alter table public.student_sessions enable row level security;
alter table public.skill_ratings enable row level security;
alter table public.practice_sessions enable row level security;
alter table public.student_medals enable row level security;
alter table public.guardian_links enable row level security;

-- Perfiles: cada uno ve y edita el suyo (el rol no se puede cambiar)
create policy "perfil propio: leer" on public.profiles for select using (id = auth.uid());
create policy "perfil propio: editar" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Cursos: solo el docente dueño
create policy "cursos: leer propios" on public.classes for select using (teacher_id = auth.uid());
create policy "cursos: crear" on public.classes for insert with check (teacher_id = auth.uid() and public.is_teacher());
create policy "cursos: editar propios" on public.classes for update using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy "cursos: borrar propios" on public.classes for delete using (teacher_id = auth.uid());

-- Estudiantes: los ve su docente, su apoderado y el propio estudiante
create policy "estudiantes: leer" on public.students for select using (public.can_view_student(id));
create policy "estudiantes: editar (docente)" on public.students for update using (public.teaches_class(class_id)) with check (public.teaches_class(class_id));
create policy "estudiantes: borrar (docente)" on public.students for delete using (public.teaches_class(class_id));

-- Progreso: solo lectura directa; se escribe con record_session()
create policy "dominio: leer" on public.skill_ratings for select using (public.can_view_student(student_id));
create policy "sesiones: leer" on public.practice_sessions for select using (public.can_view_student(student_id));
create policy "medallas: leer" on public.student_medals for select using (public.can_view_student(student_id));

-- Vínculos apoderado: los ve el apoderado y el docente del estudiante
create policy "vínculos: leer" on public.guardian_links for select
  using (parent_id = auth.uid() or public.teaches_student(student_id));

-- student_secrets y student_sessions: sin políticas (acceso solo desde funciones)

-- Permisos por columna: el rol del perfil y el consentimiento no se editan directamente
revoke update on public.profiles from anon, authenticated;
grant update (full_name, school) on public.profiles to authenticated;
revoke update on public.students from anon, authenticated;
grant update (display_name, avatar) on public.students to authenticated;
revoke insert on public.students from anon, authenticated;
revoke all on public.student_secrets from anon, authenticated;
revoke all on public.student_sessions from anon, authenticated;
revoke insert, update, delete on public.skill_ratings, public.practice_sessions, public.student_medals, public.guardian_links from anon, authenticated;

-- ---------------------------------------------------------------------
-- Funciones del docente
-- ---------------------------------------------------------------------

-- Crea un estudiante y devuelve su clave de dibujos (solo se muestra una vez)
create or replace function public.add_student(p_class uuid, p_name text, p_avatar int default 0)
returns table (id uuid, pin text)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pin text := public.new_picture_pin();
  v_id uuid;
begin
  if not public.teaches_class(p_class) then
    raise exception 'not_allowed';
  end if;
  insert into students (class_id, display_name, avatar)
  values (p_class, trim(p_name), greatest(0, least(8, coalesce(p_avatar, 0))))
  returning students.id into v_id;
  insert into student_secrets (student_id, pin_hash) values (v_id, extensions.crypt(v_pin, extensions.gen_salt('bf')));
  return query select v_id, v_pin;
end;
$$;

create or replace function public.reset_student_pin(p_student uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pin text := public.new_picture_pin();
begin
  if not public.teaches_student(p_student) then
    raise exception 'not_allowed';
  end if;
  update student_secrets
     set pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf')), failed_attempts = 0, locked_until = null
   where student_id = p_student;
  -- Cierra las sesiones abiertas con la clave anterior
  delete from student_sessions where student_id = p_student;
  return v_pin;
end;
$$;

-- Borra el progreso de un estudiante (al retirar el consentimiento)
create or replace function public.erase_student_progress(p_student uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from skill_ratings where student_id = p_student;
  delete from practice_sessions where student_id = p_student;
  delete from student_medals where student_id = p_student;
  delete from student_sessions where student_id = p_student;
$$;
revoke execute on function public.erase_student_progress(uuid) from public, anon, authenticated;

-- Consentimiento firmado en papel y entregado al docente
create or replace function public.set_paper_consent(p_student uuid, p_value boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.teaches_student(p_student) then
    raise exception 'not_allowed';
  end if;
  if p_value then
    update students set consent = true, consent_method = 'paper', consent_at = now()
     where id = p_student and consent = false;
  else
    perform public.erase_student_progress(p_student);
    update students set consent = false, consent_method = null, consent_at = null where id = p_student;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Funciones del estudiante
-- ---------------------------------------------------------------------

-- Lista para elegir el nombre en la pantalla de ingreso (solo con consentimiento)
create or replace function public.class_roster(p_code text)
returns table (class_id uuid, class_name text, grade smallint, student_id uuid, display_name text, avatar smallint)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.name, c.grade, s.id, s.display_name, s.avatar
    from classes c
    join students s on s.class_id = c.id and s.consent
   where c.code = upper(trim(p_code))
   order by s.display_name;
$$;

-- Vincula la sesión anónima actual con el estudiante si la clave es correcta
create or replace function public.student_login(p_code text, p_student uuid, p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret student_secrets%rowtype;
  v_grade smallint;
  v_consent boolean;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'no_session');
  end if;
  if exists (select 1 from profiles where id = auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'adult_session');
  end if;

  select c.grade, s.consent into v_grade, v_consent
    from students s join classes c on c.id = s.class_id
   where s.id = p_student and c.code = upper(trim(p_code));
  if v_grade is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not v_consent then
    return jsonb_build_object('ok', false, 'error', 'consent_required');
  end if;

  select * into v_secret from student_secrets where student_id = p_student for update;
  if v_secret.locked_until is not null and v_secret.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'locked', 'until', v_secret.locked_until);
  end if;

  if v_secret.pin_hash = extensions.crypt(p_pin, v_secret.pin_hash) then
    update student_secrets set failed_attempts = 0, locked_until = null where student_id = p_student;
    insert into student_sessions (auth_uid, student_id) values (auth.uid(), p_student)
      on conflict (auth_uid) do update set student_id = excluded.student_id, created_at = now();
    return jsonb_build_object('ok', true, 'grade', v_grade);
  end if;

  update student_secrets
     set failed_attempts = failed_attempts + 1,
         locked_until = case when failed_attempts + 1 >= 5 then now() + interval '15 minutes' else null end
   where student_id = p_student;
  return jsonb_build_object('ok', false, 'error', 'wrong_pin');
end;
$$;

create or replace function public.student_logout()
returns void
language sql
security definer
set search_path = public
as $$
  delete from student_sessions where auth_uid = auth.uid();
$$;

-- Datos del estudiante con sesión abierta
create or replace function public.current_student()
returns table (id uuid, display_name text, avatar smallint, grade smallint, class_name text)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.display_name, s.avatar, c.grade, c.name
    from student_sessions ss
    join students s on s.id = ss.student_id
    join classes c on c.id = s.class_id
   where ss.auth_uid = auth.uid();
$$;

-- Guarda una sesión de práctica, las estimaciones de dominio y las medallas nuevas
create or replace function public.record_session(p_session jsonb, p_ratings jsonb, p_medals text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid := public.current_student_id();
  r jsonb;
begin
  if v_student is null then
    raise exception 'no_student_session';
  end if;
  if not (select consent from students where id = v_student) then
    raise exception 'consent_required';
  end if;

  insert into practice_sessions (student_id, grade, correct, total, points, seconds, skills)
  values (
    v_student,
    (p_session ->> 'grade')::smallint,
    (p_session ->> 'correct')::smallint,
    (p_session ->> 'total')::smallint,
    (p_session ->> 'points')::int,
    least((p_session ->> 'seconds')::int, 7200),
    coalesce(array(select jsonb_array_elements_text(p_session -> 'skills')), '{}')
  );

  for r in select * from jsonb_array_elements(coalesce(p_ratings, '[]'::jsonb)) loop
    insert into skill_ratings (student_id, skill, theta, attempts, correct, last_practiced)
    values (
      v_student,
      r ->> 'skill',
      greatest(-4, least(4, (r ->> 'theta')::real)),
      greatest(0, (r ->> 'attempts')::int),
      greatest(0, (r ->> 'correct')::int),
      now()
    )
    on conflict (student_id, skill) do update
      set theta = excluded.theta,
          attempts = greatest(skill_ratings.attempts, excluded.attempts),
          correct = greatest(skill_ratings.correct, excluded.correct),
          last_practiced = now();
  end loop;

  insert into student_medals (student_id, medal)
  select v_student, m from unnest(coalesce(p_medals, '{}')) m
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------
-- Funciones del apoderado
-- ---------------------------------------------------------------------

-- Vincula al apoderado con su hijo usando el código de la tarjeta y registra el consentimiento
create or replace function public.link_guardian(p_code text, p_consent boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_student uuid;
begin
  if not public.is_parent() then
    return jsonb_build_object('ok', false, 'error', 'not_parent');
  end if;
  if not coalesce(p_consent, false) then
    return jsonb_build_object('ok', false, 'error', 'consent_required');
  end if;
  select id into v_student from students where guardian_code = upper(trim(p_code));
  if v_student is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  insert into guardian_links (parent_id, student_id) values (auth.uid(), v_student) on conflict do nothing;
  update students set consent = true, consent_method = 'online', consent_at = now()
   where id = v_student and consent = false;
  return jsonb_build_object('ok', true, 'student_id', v_student);
end;
$$;

-- Retira el consentimiento: borra todo el progreso y bloquea el ingreso
create or replace function public.revoke_consent(p_student uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.guards_student(p_student) or public.teaches_student(p_student)) then
    raise exception 'not_allowed';
  end if;
  perform public.erase_student_progress(p_student);
  update students set consent = false, consent_method = null, consent_at = null where id = p_student;
end;
$$;

create or replace function public.unlink_guardian(p_student uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from guardian_links where parent_id = auth.uid() and student_id = p_student;
$$;

-- ---------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;
grant execute on function public.class_roster(text) to anon, authenticated;
grant execute on function
  public.add_student(uuid, text, int),
  public.reset_student_pin(uuid),
  public.set_paper_consent(uuid, boolean),
  public.student_login(text, uuid, text),
  public.student_logout(),
  public.current_student(),
  public.record_session(jsonb, jsonb, text[]),
  public.link_guardian(text, boolean),
  public.revoke_consent(uuid),
  public.unlink_guardian(uuid),
  public.is_teacher(), public.is_parent(), public.teaches_class(uuid), public.teaches_student(uuid),
  public.guards_student(uuid), public.current_student_id(), public.can_view_student(uuid),
  public.new_code(int), public.new_picture_pin()
to authenticated;

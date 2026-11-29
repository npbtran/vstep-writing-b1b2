-- =====================================================================
-- VSTEP Writing B1–B2 · Cơ sở dữ liệu Supabase
-- Chạy toàn bộ tệp này MỘT LẦN trong Supabase → SQL Editor → New query → Run.
-- Tạo: bảng, phân quyền (Row Level Security), mã tham gia theo gói học.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- 1. BẢNG ----------------------------------------------------

create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  full_name     text not null default '',
  role          text not null default 'student' check (role in ('teacher','student')),
  package       text not null default 'self' check (package in ('self','feedback','intensive','tutor','group','trial')),
  goal          text not null default 'B1' check (goal in ('B1','B2')),
  cohort        text,
  review_quota  int  not null default 0 check (review_quota >= 0),   -- số bài được giáo viên chấm
  expires_at    timestamptz,                                         -- hết hạn truy cập
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.join_codes (
  id            uuid primary key default gen_random_uuid(),
  code_hash     text not null unique,            -- chỉ lưu bản băm, không lưu mã gốc
  code_hint     text,
  role          text not null default 'student' check (role in ('teacher','student')),
  package       text not null default 'self',
  access_months int  not null default 4 check (access_months between 0 and 36),  -- 0 = không giới hạn
  review_quota  int  not null default 0 check (review_quota >= 0),
  label         text not null default '',
  cohort        text,
  expires_at    timestamptz,                     -- hạn dùng của MÃ (không phải hạn học)
  max_uses      int  not null default 1 check (max_uses > 0),
  used_count    int  not null default 0,
  revoked       boolean not null default false,
  created_at    timestamptz not null default now(),
  created_by    uuid references auth.users(id) on delete set null
);

create table if not exists public.join_code_uses (
  id       bigint generated always as identity primary key,
  code_id  uuid not null references public.join_codes(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  used_at  timestamptz not null default now()
);

-- Nội dung bài học nằm ở đây (không nằm trên GitHub).
create table if not exists public.lessons (
  id          uuid primary key default gen_random_uuid(),
  slug        text unique,                                   -- mã bài, ví dụ 's2-complaint'
  stage       smallint not null default 1 check (stage between 1 and 5),  -- 1–4: lộ trình, 5: ngân hàng đề
  sort        int not null default 0,
  kind        text not null default 'lesson' check (kind in ('lesson','practice','mock')),
  task        text check (task in ('t1','t2','both')),
  level       text not null default 'B1-B2' check (level in ('B1','B2','B1-B2')),
  title       text not null,
  summary     text not null default '',
  status      text not null default 'draft' check (status in ('draft','published','unpublished')),
  publish_at  timestamptz,
  content     jsonb not null default '{"blocks":[]}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.progress (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  lesson_id   uuid not null references public.lessons(id) on delete cascade,
  done_at     timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

-- Bài viết của học viên.
--   saved     = lưu để tự luyện (không gửi chấm)
--   submitted = đã gửi giáo viên chấm (trừ 1 lượt chấm)
--   reviewed  = đã có phản hồi
create table if not exists public.submissions (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  lesson_id      uuid references public.lessons(id) on delete set null,
  task           text not null check (task in ('t1','t2')),
  task_label     text not null default '',
  prompt         jsonb not null default '{}'::jsonb,       -- bản chụp đề bài lúc làm
  body           text not null default '' check (char_length(body) <= 20000),
  word_count     int not null default 0,
  seconds_spent  int,
  student_note   text not null default '',
  status         text not null default 'saved' check (status in ('saved','submitted','reviewed')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  submitted_at   timestamptz
);

create table if not exists public.feedback (
  id             uuid primary key default gen_random_uuid(),
  submission_id  uuid not null unique references public.submissions(id) on delete cascade,
  teacher_id     uuid references auth.users(id) on delete set null,
  tf  numeric(3,1) check (tf between 0 and 10),   -- Hoàn thành yêu cầu
  oc  numeric(3,1) check (oc between 0 and 10),   -- Tổ chức bài viết
  vl  numeric(3,1) check (vl between 0 and 10),   -- Từ vựng
  ga  numeric(3,1) check (ga between 0 and 10),   -- Ngữ pháp
  tf_comment text not null default '',
  oc_comment text not null default '',
  vl_comment text not null default '',
  ga_comment text not null default '',
  corrected     text not null default '',          -- bài chữa, dùng {{sai|đúng}} để đánh dấu lỗi
  strengths     text not null default '',
  improvements  text not null default '',
  released      boolean not null default false,
  released_at   timestamptz,
  seen_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists submissions_student_idx on public.submissions(student_id);
create index if not exists submissions_status_idx  on public.submissions(status);
create index if not exists lessons_stage_idx       on public.lessons(stage, sort);

-- ---------- 2. HÀM HỖ TRỢ ---------------------------------------------

create or replace function public.hash_code(p_code text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(convert_to(regexp_replace(upper(coalesce(p_code,'')), '\s', '', 'g'), 'UTF8'), 'sha256'), 'hex')
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher' and active)
$$;

-- Học viên còn quyền học: tài khoản đang mở và chưa hết hạn.
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and active
                   and (role = 'teacher' or expires_at is null or expires_at > now()))
$$;

create or replace function public.reviews_left(p_user uuid default auth.uid())
returns int language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce((select review_quota from public.profiles where id = p_user), 0)
         - (select count(*)::int from public.submissions
             where student_id = p_user and status in ('submitted','reviewed')))
$$;

-- ---------- 3. ĐĂNG KÝ BẰNG MÃ THAM GIA --------------------------------

create or replace function public.check_join_code(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when c.id is null then jsonb_build_object('ok', false)
              else jsonb_build_object('ok', true, 'package', c.package, 'role', c.role) end
  from (select 1) x
  left join public.join_codes c
    on c.code_hash = public.hash_code(p_code) and not c.revoked
   and (c.expires_at is null or c.expires_at > now()) and c.used_count < c.max_uses
$$;

create or replace function public.before_auth_user_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_code public.join_codes;
begin
  select * into v_code from public.join_codes
   where code_hash = public.hash_code(new.raw_user_meta_data->>'join_code') for update;
  if not found or v_code.revoked
     or (v_code.expires_at is not null and v_code.expires_at <= now())
     or v_code.used_count >= v_code.max_uses then
    raise exception 'INVALID_JOIN_CODE';
  end if;
  update public.join_codes set used_count = used_count + 1 where id = v_code.id;
  new.raw_user_meta_data := (coalesce(new.raw_user_meta_data, '{}'::jsonb) - 'join_code')
                            || jsonb_build_object('join_code_id', v_code.id);
  return new;
end $$;

create or replace function public.after_auth_user_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_code public.join_codes; v_goal text;
begin
  select * into v_code from public.join_codes where id = (new.raw_user_meta_data->>'join_code_id')::uuid;
  v_goal := case when new.raw_user_meta_data->>'goal' = 'B2' then 'B2' else 'B1' end;
  insert into public.profiles (id, email, full_name, role, package, goal, cohort, review_quota, expires_at)
  values (new.id, new.email,
          left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
          v_code.role, v_code.package, v_goal, v_code.cohort, v_code.review_quota,
          case when v_code.role = 'teacher' or v_code.access_months = 0 then null
               else now() + make_interval(months => v_code.access_months) end);
  insert into public.join_code_uses (code_id, user_id) values (v_code.id, new.id);
  return new;
end $$;

drop trigger if exists on_auth_user_before_insert on auth.users;
create trigger on_auth_user_before_insert before insert on auth.users
  for each row execute function public.before_auth_user_insert();
drop trigger if exists on_auth_user_after_insert on auth.users;
create trigger on_auth_user_after_insert after insert on auth.users
  for each row execute function public.after_auth_user_insert();

-- Giáo viên tạo mã học viên theo gói. Mã gốc chỉ trả về MỘT LẦN.
create or replace function public.create_join_code(
  p_label text, p_cohort text, p_package text, p_access_months int,
  p_review_quota int, p_expires_at timestamptz, p_max_uses int)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_raw text := ''; i int;
begin
  if not public.is_teacher() then raise exception 'NOT_ALLOWED'; end if;
  if p_package not in ('self','feedback','intensive','tutor','group','trial') then raise exception 'BAD_PACKAGE'; end if;
  if coalesce(p_max_uses, 0) < 1 or p_max_uses > 500 then raise exception 'BAD_MAX_USES'; end if;
  for i in 1..8 loop
    v_raw := v_raw || substr(v_alpha, 1 + (get_byte(uuid_send(gen_random_uuid()), 0) % 32), 1);
  end loop;
  v_raw := 'VW-' || substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4);
  insert into public.join_codes (code_hash, code_hint, role, package, access_months, review_quota,
                                 label, cohort, expires_at, max_uses, created_by)
  values (public.hash_code(v_raw), right(v_raw, 4), 'student', p_package,
          coalesce(p_access_months, 4), greatest(0, coalesce(p_review_quota, 0)),
          coalesce(p_label, ''), nullif(trim(p_cohort), ''), p_expires_at, p_max_uses, auth.uid());
  return v_raw;
end $$;

create or replace function public.teacher_set_password(p_user uuid, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_teacher() then raise exception 'NOT_ALLOWED'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'PASSWORD_TOO_SHORT'; end if;
  if not exists (select 1 from public.profiles where id = p_user and role = 'student') then
    raise exception 'NOT_A_STUDENT';
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now() where id = p_user;
end $$;

create or replace function public.update_my_profile(p_name text, p_goal text)
returns void language sql security definer set search_path = public as $$
  update public.profiles
     set full_name = left(trim(p_name), 120),
         goal = case when p_goal in ('B1','B2') then p_goal else goal end
   where id = auth.uid()
$$;

-- Gửi bài đã lưu cho giáo viên chấm (kiểm tra lượt chấm còn lại).
create or replace function public.submit_for_review(p_submission uuid, p_note text default '')
returns text language plpgsql security definer set search_path = public as $$
declare s public.submissions;
begin
  select * into s from public.submissions where id = p_submission and student_id = auth.uid() for update;
  if not found then return 'not_found'; end if;
  if not public.is_active_user() then return 'expired'; end if;
  if s.status <> 'saved' then return 'already'; end if;
  if s.word_count < 20 then return 'too_short'; end if;
  if public.reviews_left(auth.uid()) < 1 then return 'no_quota'; end if;
  update public.submissions
     set status = 'submitted', submitted_at = now(), student_note = left(coalesce(p_note, ''), 1000)
   where id = s.id;
  return 'ok';
end $$;

create or replace function public.mark_feedback_seen(p_feedback uuid)
returns void language sql security definer set search_path = public as $$
  update public.feedback f set seen_at = coalesce(f.seen_at, now())
   where f.id = p_feedback and f.released
     and exists (select 1 from public.submissions s where s.id = f.submission_id and s.student_id = auth.uid())
$$;

-- ---------- 4. TỰ ĐỘNG --------------------------------------------------

create or replace function public.touch_updated()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists lessons_touch on public.lessons;
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated();
drop trigger if exists subs_touch on public.submissions;
create trigger subs_touch before update on public.submissions for each row execute function public.touch_updated();

create or replace function public.feedback_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.released and (tg_op = 'INSERT' or not old.released) then
    new.released_at := now();
    update public.submissions set status = 'reviewed' where id = new.submission_id;
  end if;
  return new;
end $$;
drop trigger if exists feedback_touch on public.feedback;
create trigger feedback_touch before insert or update on public.feedback
  for each row execute function public.feedback_touch();

-- ---------- 5. PHÂN QUYỀN (ROW LEVEL SECURITY) -------------------------

alter table public.profiles       enable row level security;
alter table public.join_codes     enable row level security;
alter table public.join_code_uses enable row level security;
alter table public.lessons        enable row level security;
alter table public.progress       enable row level security;
alter table public.submissions    enable row level security;
alter table public.feedback       enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_teacher());
drop policy if exists profiles_teacher_update on public.profiles;
create policy profiles_teacher_update on public.profiles for update to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists codes_teacher on public.join_codes;
create policy codes_teacher on public.join_codes for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
drop policy if exists code_uses_teacher on public.join_code_uses;
create policy code_uses_teacher on public.join_code_uses for select to authenticated
  using (public.is_teacher());

drop policy if exists lessons_select on public.lessons;
create policy lessons_select on public.lessons for select to authenticated
  using (public.is_teacher()
         or (public.is_active_user() and status = 'published' and coalesce(publish_at, created_at) <= now()));
drop policy if exists lessons_teacher_all on public.lessons;
create policy lessons_teacher_all on public.lessons for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists progress_own on public.progress;
create policy progress_own on public.progress for all to authenticated
  using (student_id = auth.uid() or public.is_teacher())
  with check (student_id = auth.uid() and public.is_active_user());

drop policy if exists subs_select on public.submissions;
create policy subs_select on public.submissions for select to authenticated
  using (student_id = auth.uid() or public.is_teacher());
-- Học viên chỉ tạo bài ở trạng thái "saved"; gửi chấm phải qua hàm submit_for_review.
drop policy if exists subs_insert on public.submissions;
create policy subs_insert on public.submissions for insert to authenticated
  with check (student_id = auth.uid() and public.is_active_user() and status = 'saved' and submitted_at is null);
drop policy if exists subs_update_own on public.submissions;
create policy subs_update_own on public.submissions for update to authenticated
  using (student_id = auth.uid() and status = 'saved')
  with check (student_id = auth.uid() and status = 'saved' and submitted_at is null);
drop policy if exists subs_delete_own on public.submissions;
create policy subs_delete_own on public.submissions for delete to authenticated
  using ((student_id = auth.uid() and status = 'saved') or public.is_teacher());
drop policy if exists subs_teacher_update on public.submissions;
create policy subs_teacher_update on public.submissions for update to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists fb_select on public.feedback;
create policy fb_select on public.feedback for select to authenticated
  using (public.is_teacher()
         or (released and exists (select 1 from public.submissions s
                                  where s.id = submission_id and s.student_id = auth.uid())));
drop policy if exists fb_teacher_all on public.feedback;
create policy fb_teacher_all on public.feedback for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
grant execute on function public.check_join_code(text) to anon, authenticated;
revoke execute on function public.create_join_code(text, text, text, int, int, timestamptz, int) from anon, public;
grant execute on function public.create_join_code(text, text, text, int, int, timestamptz, int) to authenticated;
revoke execute on function public.teacher_set_password(uuid, text) from anon, public;
grant execute on function public.teacher_set_password(uuid, text) to authenticated;
revoke execute on function public.submit_for_review(uuid, text) from anon, public;
grant execute on function public.submit_for_review(uuid, text) to authenticated;

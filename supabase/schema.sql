create extension if not exists "pgcrypto";

create table if not exists public.tests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  code text not null unique,
  instructions text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  part int not null check (part in (1, 2, 3)),
  prompt text not null,
  native_audio_path text,
  preparation_seconds int not null default 30 check (preparation_seconds >= 0),
  speaking_seconds int not null default 60 check (speaking_seconds > 0),
  sort_order int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  student_name text not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'reviewed')),
  score numeric(4, 1),
  feedback text,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  audio_path text not null,
  duration_seconds int,
  created_at timestamptz not null default now(),
  unique (submission_id, question_id)
);

create index if not exists questions_test_id_idx on public.questions(test_id);
create index if not exists submissions_test_id_idx on public.submissions(test_id);
create index if not exists answers_submission_id_idx on public.answers(submission_id);

alter table public.tests enable row level security;
alter table public.questions enable row level security;
alter table public.submissions enable row level security;
alter table public.answers enable row level security;

drop policy if exists "mvp read tests" on public.tests;
drop policy if exists "mvp write tests" on public.tests;
drop policy if exists "mvp read questions" on public.questions;
drop policy if exists "mvp write questions" on public.questions;
drop policy if exists "mvp read submissions" on public.submissions;
drop policy if exists "mvp write submissions" on public.submissions;
drop policy if exists "mvp read answers" on public.answers;
drop policy if exists "mvp write answers" on public.answers;

create policy "mvp read tests" on public.tests for select using (true);
create policy "mvp write tests" on public.tests for all using (true) with check (true);
create policy "mvp read questions" on public.questions for select using (true);
create policy "mvp write questions" on public.questions for all using (true) with check (true);
create policy "mvp read submissions" on public.submissions for select using (true);
create policy "mvp write submissions" on public.submissions for all using (true) with check (true);
create policy "mvp read answers" on public.answers for select using (true);
create policy "mvp write answers" on public.answers for all using (true) with check (true);

insert into storage.buckets (id, name, public)
values ('speaking-audio', 'speaking-audio', true)
on conflict (id) do update set public = true;

drop policy if exists "mvp public audio read" on storage.objects;
drop policy if exists "mvp public audio write" on storage.objects;

create policy "mvp public audio read"
on storage.objects for select
using (bucket_id = 'speaking-audio');

create policy "mvp public audio write"
on storage.objects for all
using (bucket_id = 'speaking-audio')
with check (bucket_id = 'speaking-audio');

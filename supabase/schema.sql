-- Novel-me-Novel Supabase PostgreSQL Schema
-- Run this script once in the Supabase SQL Editor before deploying to Vercel.

create table if not exists public.novel_users (
  username text primary key,
  username_lower text unique not null,
  chapters_completed integer not null default 0,
  completed_chapter_ids jsonb not null default '[]'::jsonb,
  bookmarked_story_ids jsonb not null default '[]'::jsonb,
  last_read_by_story jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.novel_stories (
  id text primary key,
  title text not null,
  author text not null references public.novel_users(username) on delete cascade,
  genres jsonb not null default '["Fantasy"]'::jsonb,
  status text not null default 'Ongoing' check (status in ('Ongoing', 'Completed')),
  synopsis text not null,
  cover_image text,
  cover_gradient text not null,
  views integer not null default 0,
  ratings jsonb not null default '{}'::jsonb,
  average_rating numeric(3, 1) not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.novel_chapters (
  id text primary key,
  story_id text not null references public.novel_stories(id) on delete cascade,
  chapter_number integer not null check (chapter_number >= 1),
  title text not null,
  content text not null,
  top_author_note text not null default '',
  bottom_author_note text not null default '',
  status text not null default 'draft' check (status in ('published', 'draft')),
  word_count integer not null default 0,
  views integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.novel_comments (
  id text primary key,
  story_id text not null references public.novel_stories(id) on delete cascade,
  chapter_id text not null references public.novel_chapters(id) on delete cascade,
  username text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_novel_stories_author on public.novel_stories (author);
create index if not exists idx_novel_chapters_story on public.novel_chapters (story_id, chapter_number);
create index if not exists idx_novel_comments_chapter on public.novel_comments (chapter_id, created_at);

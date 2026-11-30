-- Portfolio AI Chatbot — Supabase pgvector schema
-- Verified embedding dimension for nomic-embed-text:latest / @cf/baai/bge-base-en-v1.5: 768

create extension if not exists vector;

create table if not exists public.portfolios (
  id uuid primary key default gen_random_uuid(),
  submitted_url text not null,
  normalized_url text not null unique,
  normalized_host text not null,
  crawl_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portfolios
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.portfolio_chunks (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  source_url text not null,
  page_title text not null default '',
  chunk_text text not null,
  embedding vector(768) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.portfolios(id) on delete cascade,
  question text not null,
  reason text not null default 'not_found',
  created_at timestamptz not null default now()
);

create index if not exists portfolio_chunks_portfolio_id_idx
  on public.portfolio_chunks (portfolio_id);

create index if not exists portfolio_chunks_embedding_hnsw_idx
  on public.portfolio_chunks using hnsw (embedding vector_cosine_ops);

create index if not exists unanswered_questions_portfolio_id_idx
  on public.unanswered_questions (portfolio_id);

-- Lock down direct client/anon access; server routes use SUPABASE_SERVICE_ROLE_KEY.
alter table public.portfolios enable row level security;
alter table public.portfolio_chunks enable row level security;
alter table public.unanswered_questions enable row level security;

create or replace function public.match_portfolio_chunks(
  p_portfolio_id uuid,
  p_query_embedding vector(768),
  p_match_count int default 5
)
returns table (
  chunk_text text,
  source_url text,
  page_title text,
  similarity float
)
language sql
stable
as $$
  select
    pc.chunk_text,
    pc.source_url,
    pc.page_title,
    1 - (pc.embedding <=> p_query_embedding) as similarity
  from public.portfolio_chunks pc
  where pc.portfolio_id = p_portfolio_id
  order by pc.embedding <=> p_query_embedding asc
  limit greatest(1, least(coalesce(p_match_count, 5), 20));
$$;

-- Report a Reaction: anonymous, self-reported symptom reports per product.
-- Privacy design: raw rows are NEVER publicly readable (RLS has no SELECT
-- policy). Shoppers only ever see aggregates through reaction_notices(),
-- which returns a (symptom, shared-trait) group only once at least 3
-- distinct reporters have reported it.

create table if not exists public.product_reactions (
  id uuid primary key default gen_random_uuid(),
  barcode text not null,
  product_name text,
  reporter_id uuid not null,
  symptom text not null check (symptom in (
    'nausea', 'stomach_pain', 'bloating', 'vomiting', 'diarrhea',
    'rash', 'headache', 'allergic_reaction', 'other'
  )),
  severity text not null check (severity in ('mild', 'moderate', 'severe')),
  onset text not null check (onset in ('within_hour', 'same_day', 'next_day')),
  traits text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (barcode, reporter_id, symptom)
);

alter table public.product_reactions enable row level security;

drop policy if exists "reactions_insert" on public.product_reactions;
create policy "reactions_insert" on public.product_reactions
  for insert to anon, authenticated with check (true);

-- Upserts (a reporter re-submitting the same symptom updates their report)
-- need an UPDATE policy. Rows are anonymous and their ids are undiscoverable
-- (no SELECT policy exists), so this cannot be used to read anyone's data.
drop policy if exists "reactions_update" on public.product_reactions;
create policy "reactions_update" on public.product_reactions
  for update to anon, authenticated using (true) with check (true);

create or replace function public.reaction_notices(p_barcode text, p_traits text[])
returns table (symptom text, trait text, report_count bigint)
language sql
security definer
set search_path = public
stable
as $$
  select r.symptom, t.trait, count(distinct r.reporter_id)::bigint
  from public.product_reactions r
  cross join lateral unnest(r.traits) as t(trait)
  where r.barcode = p_barcode
    and t.trait = any (p_traits)
  group by r.symptom, t.trait
  having count(distinct r.reporter_id) >= 3
  order by count(distinct r.reporter_id) desc, r.symptom;
$$;

grant execute on function public.reaction_notices(text, text[]) to anon, authenticated;

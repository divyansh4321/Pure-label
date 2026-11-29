-- Submissions go through this SECURITY DEFINER function instead of a direct
-- client upsert: with RLS enabled and (deliberately) no SELECT policy on
-- product_reactions, Postgres rejects INSERT ... ON CONFLICT DO UPDATE from
-- the anon role even when INSERT and UPDATE policies exist. Running the
-- upsert inside a definer function keeps raw rows unreadable while letting
-- a reporter insert or update their own report atomically.

create or replace function public.submit_reaction(
  p_barcode text,
  p_product_name text,
  p_reporter_id uuid,
  p_symptom text,
  p_severity text,
  p_onset text,
  p_traits text[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.product_reactions
    (barcode, product_name, reporter_id, symptom, severity, onset, traits)
  values
    (p_barcode, p_product_name, p_reporter_id, p_symptom, p_severity, p_onset,
     coalesce(p_traits, '{}'))
  on conflict (barcode, reporter_id, symptom) do update
    set severity = excluded.severity,
        onset = excluded.onset,
        traits = excluded.traits,
        product_name = excluded.product_name,
        created_at = now();
end;
$$;

grant execute on function public.submit_reaction(text, text, uuid, text, text, text, text[])
  to anon, authenticated;

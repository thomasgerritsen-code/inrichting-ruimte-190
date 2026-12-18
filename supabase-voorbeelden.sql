-- Gedeelde voorbeelden voor "Inrichting ruimte 1.90".
-- Plak dit in Supabase: SQL Editor > New query > Run.

create table if not exists public.voorbeelden (
  id       bigint generated always as identity primary key,
  gemaakt  timestamptz not null default now(),
  naam     text  not null check (char_length(naam) between 1 and 60),
  maker    text  not null check (char_length(maker) between 1 and 40),
  data     jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  eigenaar text  not null check (eigenaar ~ '^[0-9a-f]{64}$')  -- hash van de geheime sleutel van de browser
);

alter table public.voorbeelden enable row level security;

-- Iedereen mag lezen en toevoegen; niemand mag wijzigen.
drop policy if exists "iedereen leest" on public.voorbeelden;
create policy "iedereen leest" on public.voorbeelden for select to anon, authenticated using (true);
drop policy if exists "iedereen voegt toe" on public.voorbeelden;
create policy "iedereen voegt toe" on public.voorbeelden for insert to anon, authenticated with check (true);

revoke all on public.voorbeelden from anon, authenticated;
grant select, insert on public.voorbeelden to anon, authenticated;

-- Verwijderen kan alleen met de geheime sleutel van de browser die het voorbeeld deelde.
create or replace function public.verwijder_voorbeeld(p_id bigint, p_sleutel text)
returns boolean
language sql
security definer
set search_path = public
as $$
  with weg as (
    delete from public.voorbeelden
    where id = p_id and eigenaar = encode(sha256(convert_to(p_sleutel, 'UTF8')), 'hex')
    returning 1
  )
  select exists (select 1 from weg);
$$;

revoke all on function public.verwijder_voorbeeld(bigint, text) from public;
grant execute on function public.verwijder_voorbeeld(bigint, text) to anon, authenticated;

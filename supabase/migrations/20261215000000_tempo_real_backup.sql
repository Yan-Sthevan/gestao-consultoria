-- aplicada no projeto em 15/12/2026 (tempo_real_backup)
-- YB Gestão: avisos em tempo real e backup semanal automático.

-- ── 1. Tempo real ───────────────────────────────────────────────────────
-- O app escuta as gravações feitas em outro aparelho (as políticas de dono continuam valendo).
do $$
declare t text;
begin
  foreach t in array array['clientes','consultorias','encontros','pagamentos','orcamentos','configuracao'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ── 2. Backup automático ────────────────────────────────────────────────
-- Uma cópia completa por semana (segunda, 3h de Brasília), guardando as 12 mais recentes de cada conta.
-- Pelo app dá para fazer uma cópia na hora, baixar e restaurar.
create table if not exists public.backups (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  origem text not null default 'manual' check (origem in ('semanal', 'manual')),
  dados jsonb not null
);
create index if not exists backups_user_criado on public.backups (user_id, criado_em desc);
alter table public.backups enable row level security;
drop policy if exists "dono le" on public.backups;
drop policy if exists "dono cria" on public.backups;
drop policy if exists "dono apaga" on public.backups;
create policy "dono le" on public.backups for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.backups for insert to authenticated with check ((select auth.uid()) = user_id and origem = 'manual');
create policy "dono apaga" on public.backups for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.backups from anon;
grant select, insert, delete on public.backups to authenticated;

-- Funções internas ficam fora do schema público (não viram rota da API).
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

-- Mantém só as 12 cópias mais recentes de cada conta.
create or replace function privado.podar_backups()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.backups b
  where b.user_id = new.user_id
    and b.id not in (select id from public.backups where user_id = new.user_id order by criado_em desc, id desc limit 12);
  return null;
end $$;
drop trigger if exists podar on public.backups;
create trigger podar after insert on public.backups for each row execute function privado.podar_backups();

-- Monta a cópia de cada conta direto das tabelas (o mesmo formato do backup exportado pelo app).
create or replace function privado.fazer_backups()
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  for u in
    select user_id from public.configuracao
    union select user_id from public.clientes
    union select user_id from public.consultorias
  loop
    insert into public.backups (user_id, origem, dados)
    select u, 'semanal', jsonb_build_object(
      'versao', 1,
      'exemplo', coalesce((select (c.data ->> 'exemplo')::boolean from public.configuracao c where c.user_id = u), false),
      'config', (select c.data -> 'config' from public.configuracao c where c.user_id = u),
      'clientes', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.clientes x where x.user_id = u), '[]'::jsonb),
      'consultorias', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.consultorias x where x.user_id = u), '[]'::jsonb),
      'encontros', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.encontros x where x.user_id = u), '[]'::jsonb),
      'pagamentos', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.pagamentos x where x.user_id = u), '[]'::jsonb),
      'orcamentos', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.orcamentos x where x.user_id = u), '[]'::jsonb)
    );
  end loop;
end $$;
revoke all on function privado.fazer_backups() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
  if exists (select 1 from cron.job where jobname = 'yb-backup-semanal') then
    perform cron.unschedule('yb-backup-semanal');
  end if;
  perform cron.schedule('yb-backup-semanal', '0 6 * * 1', 'select privado.fazer_backups()');
end $$;

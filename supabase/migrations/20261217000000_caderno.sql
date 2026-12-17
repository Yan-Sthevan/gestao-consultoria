-- aplicada no projeto em 17/12/2026 (caderno)
-- YB Gestão: Caderno (gestao.yan.pro.br/caderno).
-- Cadernos e as folhas de cada um, no mesmo formato das outras coleções: um documento JSON por linha.

do $$
declare t text;
begin
  foreach t in array array['cadernos','folhas'] loop
    execute format($f$
      create table if not exists public.%1$I (
        user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
        id text not null,
        data jsonb not null,
        criado_em timestamptz not null default now(),
        atualizado_em timestamptz not null default now(),
        primary key (user_id, id)
      );
      alter table public.%1$I enable row level security;
      drop policy if exists "dono le" on public.%1$I;
      drop policy if exists "dono cria" on public.%1$I;
      drop policy if exists "dono altera" on public.%1$I;
      drop policy if exists "dono apaga" on public.%1$I;
      create policy "dono le" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id);
      create policy "dono cria" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id);
      create policy "dono altera" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
      create policy "dono apaga" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id);
      drop trigger if exists tocar on public.%1$I;
      create trigger tocar before update on public.%1$I for each row execute function public.tocar_atualizado_em();
      revoke all on public.%1$I from anon;
      grant select, insert, update, delete on public.%1$I to authenticated;
    $f$, t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- O backup semanal passa a levar o caderno.
create or replace function privado.fazer_backups()
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  for u in
    select user_id from public.configuracao
    union select user_id from public.clientes
    union select user_id from public.consultorias
    union select user_id from public.cadernos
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
      'orcamentos', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.orcamentos x where x.user_id = u), '[]'::jsonb),
      'cadernos', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.cadernos x where x.user_id = u), '[]'::jsonb),
      'folhas', coalesce((select jsonb_agg(x.data order by x.criado_em) from public.folhas x where x.user_id = u), '[]'::jsonb)
    );
  end loop;
end $$;
revoke all on function privado.fazer_backups() from public, anon, authenticated;

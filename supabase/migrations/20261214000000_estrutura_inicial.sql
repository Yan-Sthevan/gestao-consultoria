-- aplicada no projeto em 14/12/2026 (estrutura_inicial)
-- YB Gestão: cada registro é um documento JSON do app, separado por usuário.
-- Coleções: clientes, consultorias, encontros, pagamentos, orcamentos.

create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['clientes','consultorias','encontros','pagamentos','orcamentos'] loop
    execute format($f$
      create table public.%1$I (
        user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
        id text not null,
        data jsonb not null,
        criado_em timestamptz not null default now(),
        atualizado_em timestamptz not null default now(),
        primary key (user_id, id)
      );
      alter table public.%1$I enable row level security;
      create policy "dono le" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id);
      create policy "dono cria" on public.%1$I for insert to authenticated with check ((select auth.uid()) = user_id);
      create policy "dono altera" on public.%1$I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
      create policy "dono apaga" on public.%1$I for delete to authenticated using ((select auth.uid()) = user_id);
      create trigger tocar before update on public.%1$I for each row execute function public.tocar_atualizado_em();
      revoke all on public.%1$I from anon;
      grant select, insert, update, delete on public.%1$I to authenticated;
    $f$, t);
  end loop;
end $$;

-- Configurações (dados do consultor, catálogo, padrões do orçamento): uma linha por usuário
create table public.configuracao (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  atualizado_em timestamptz not null default now()
);
alter table public.configuracao enable row level security;
create policy "dono le" on public.configuracao for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.configuracao for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.configuracao for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.configuracao for delete to authenticated using ((select auth.uid()) = user_id);
create trigger tocar before update on public.configuracao for each row execute function public.tocar_atualizado_em();
revoke all on public.configuracao from anon;
grant select, insert, update, delete on public.configuracao to authenticated;

-- Link secreto da agenda por assinatura (iCal). Lido só pela função agenda-ics, com a chave de serviço.
create table public.agenda_token (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  criado_em timestamptz not null default now()
);
alter table public.agenda_token enable row level security;
create policy "dono le" on public.agenda_token for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.agenda_token for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.agenda_token for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.agenda_token from anon;
grant select, insert, delete on public.agenda_token to authenticated;

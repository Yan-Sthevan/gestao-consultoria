-- App de Diagnóstico (repositório diagnostico-consultoria): tabela de diagnósticos.
-- Só cria objetos novos; não altera tabelas nem registros existentes.

-- Diagnósticos: um por linha, separados por usuário. Usados pelo app de Diagnóstico.
create table public.diagnosticos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  cliente_id text not null,
  cliente_nome text not null, -- cópia preenchida pelo gatilho
  tipo text not null check (tipo in ('inicial', 'etapa_dois', 'revisao_contrato')),
  situacao text not null default 'em_andamento' check (situacao in ('em_andamento', 'concluido')),
  data date not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id)
);
create index diagnosticos_cliente on public.diagnosticos (user_id, cliente_id);

-- Exige um cliente existente do mesmo usuário e copia o nome dele.
-- Sem chave estrangeira: o app de Orçamento apaga e recria clientes ao desfazer uma exclusão.
create function public.conferir_cliente_diagnostico()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.cliente_id = old.cliente_id then
    return new;
  end if;
  select coalesce(nullif(c.data ->> 'nome', ''), 'Cliente sem nome') into new.cliente_nome
  from public.clientes c
  where c.user_id = new.user_id and c.id = new.cliente_id;
  if not found then
    raise exception 'Cliente não encontrado.' using errcode = 'foreign_key_violation';
  end if;
  return new;
end $$;
revoke all on function public.conferir_cliente_diagnostico() from public, anon, authenticated;

create trigger conferir_cliente before insert or update of cliente_id on public.diagnosticos
  for each row execute function public.conferir_cliente_diagnostico();
create trigger tocar before update on public.diagnosticos
  for each row execute function public.tocar_atualizado_em();

alter table public.diagnosticos enable row level security;
create policy "dono le" on public.diagnosticos for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.diagnosticos for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.diagnosticos for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.diagnosticos for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.diagnosticos from anon;
grant select, insert, update, delete on public.diagnosticos to authenticated;

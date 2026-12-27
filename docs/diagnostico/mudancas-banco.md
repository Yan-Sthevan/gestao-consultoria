# Mudanças no banco: Diagnóstico

| Mudança | Etapa | Situação |
|---|---|---|
| 1. Diagnósticos | 1 | Aplicada: `20261227000000_diagnosticos.sql` |
| 2. Radar de Maturidade | 2 | Aplicada: `20261227100000_radar.sql` |
| 3. Observações com foto | 3 | Aplicada: `20261227200000_observacoes.sql` |
| 4. Achados e plano de ação | 4 | Aguardando aprovação |

`diagnosticos` não tem chave estrangeira para `clientes` de propósito. O "Desfazer" e a restauração de backup do gestão apagam e recriam o cliente com o mesmo `id`: com cascata, os diagnósticos seriam perdidos; com bloqueio, a sincronização falharia. Um gatilho confere o cliente na criação e guarda uma cópia do nome.

## 3. Observações com foto

Cria a tabela `observacoes` e o bucket privado de mesmo nome. Não altera nenhuma tabela do Orçamento.

- Texto e área são obrigatórios. A foto é opcional, uma por observação.
- As fotos ficam em `conta/cliente/diagnóstico/arquivo.jpg`. O banco só aceita o envio se o diagnóstico existir e for daquele cliente.
- O bucket aceita só JPEG, até 5 MB. O app reduz a foto e converte antes de enviar.
- Sem login, ou com outra conta, nada é visível.

### Como desfazer

Apaga todas as observações. Antes, esvazie e exclua o bucket `observacoes` pelo painel do Supabase, em Storage.

```sql
drop policy "observacoes: dono le" on storage.objects;
drop policy "observacoes: dono apaga" on storage.objects;
drop policy "observacoes: dono envia" on storage.objects;
drop table public.observacoes;
```

## 4. Achados e plano de ação

Cria as tabelas `achados`, `evidencias` e `acoes`. Não altera nenhuma tabela do Orçamento. Em `observacoes`, só acrescenta uma restrição, sem mudar registros.

- **Achado:** título, área, impacto e esforço são obrigatórios. Causa e custo mensal podem ficar em branco.
- **Evidência:** é uma resposta ou uma observação do mesmo diagnóstico. A resposta precisa estar como "Não" ou "Parcial" ao ser ligada; se mudar depois, a evidência continua.
- **Pelo menos uma evidência:** o banco recusa criar um achado sem evidência, retirar a última ou excluir a observação que seja a única.
- **Ação:** exige um achado com causa definida. Enquanto houver ações, a causa não pode ser apagada.
- **Exclusão:** excluir um achado apaga as ações e as ligações dele. As respostas e observações continuam.
- **Função `criar_achado`:** grava o achado e as evidências juntos, ou nada. Roda com as permissões de quem está logado.
- Sem login, ou com outra conta, nada é visível.

Cuidado na tela: hoje, a exclusão de uma observação apaga a foto antes do registro. A tela precisa conferir antes se a observação é a única evidência de um achado, para não perder a foto e só depois receber a recusa.

Testada em banco local, com dados fictícios: 15 cenários, desfazer e reaplicar. Não foram testadas duas alterações ao mesmo tempo.

Arquivo sugerido: `20261228000000_achados.sql`.

```sql
-- Diagnóstico: achados, evidências e ações.

-- Permite às evidências conferir que a observação é do mesmo diagnóstico.
alter table public.observacoes add constraint observacoes_no_diagnostico unique (user_id, id, diagnostico_id);

create table public.achados (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  diagnostico_id uuid not null,
  titulo text not null check (btrim(titulo) <> ''),
  area text not null check (area in ('estrategia', 'financeiro', 'pessoas', 'comercial', 'marketing', 'operacoes', 'compras', 'tecnologia', 'governanca')),
  causa text check (btrim(causa) <> ''), -- nulo = ainda não definida
  custo_mensal numeric(12,2) check (custo_mensal >= 0), -- custo do problema para o cliente, em reais
  impacto smallint not null check (impacto between 1 and 5),
  esforco smallint not null check (esforco between 1 and 5),
  situacao text not null default 'aberto' check (situacao in ('aberto', 'em_tratamento', 'resolvido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, id, diagnostico_id),
  foreign key (user_id, diagnostico_id) references public.diagnosticos (user_id, id) on delete cascade
);
create index achados_diagnostico on public.achados (user_id, diagnostico_id);

-- Cada evidência é uma resposta do Radar ou uma observação, sempre do mesmo diagnóstico do achado.
create table public.evidencias (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  achado_id uuid not null,
  diagnostico_id uuid not null,
  resposta_id uuid,
  observacao_id uuid,
  criado_em timestamptz not null default now(),
  primary key (user_id, id),
  constraint evidencias_uma_origem check (num_nonnulls(resposta_id, observacao_id) = 1),
  unique (user_id, achado_id, resposta_id),
  unique (user_id, achado_id, observacao_id),
  foreign key (user_id, achado_id, diagnostico_id) references public.achados (user_id, id, diagnostico_id) on delete cascade,
  foreign key (user_id, resposta_id) references public.respostas (user_id, id) on delete cascade,
  foreign key (user_id, observacao_id, diagnostico_id) references public.observacoes (user_id, id, diagnostico_id) on delete cascade
);
create index evidencias_resposta on public.evidencias (user_id, resposta_id);
create index evidencias_observacao on public.evidencias (user_id, observacao_id);

-- Toda ação nasce de um achado e é apagada com ele.
create table public.acoes (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  achado_id uuid not null,
  o_que text not null check (btrim(o_que) <> ''),
  por_que text not null check (btrim(por_que) <> ''),
  responsavel text check (btrim(responsavel) <> ''), -- nulo = sem responsável
  prazo date, -- nulo = sem prazo
  situacao text not null default 'a_fazer' check (situacao in ('a_fazer', 'em_andamento', 'concluida')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, achado_id) references public.achados (user_id, id) on delete cascade
);
create index acoes_achado on public.acoes (user_id, achado_id);

-- A resposta precisa ser do mesmo diagnóstico e estar como "Não" ou "Parcial" ao ser ligada.
create function public.conferir_evidencia()
returns trigger language plpgsql set search_path = '' as $$
declare r text;
begin
  if new.resposta_id is null then
    return new;
  end if;
  select x.resposta into r
  from public.respostas x
  join public.medicoes m on m.user_id = x.user_id and m.id = x.medicao_id
  where x.user_id = new.user_id and x.id = new.resposta_id and m.diagnostico_id = new.diagnostico_id;
  if not found then
    raise exception 'Esta resposta não é deste diagnóstico.';
  end if;
  if r is null or r not in ('nao', 'parcial') then
    raise exception 'Só respostas "Não" ou "Parcial" podem ser evidência.';
  end if;
  return new;
end $$;
revoke all on function public.conferir_evidencia() from public, anon, authenticated;
create trigger conferir before insert on public.evidencias
  for each row execute function public.conferir_evidencia();

-- Um achado nunca fica sem evidência: vale ao criar o achado, ao retirar uma evidência
-- e ao excluir uma observação. Se o achado ou o diagnóstico inteiro estiver sendo excluído, não se aplica.
create function public.exigir_evidencia()
returns trigger language plpgsql set search_path = '' as $$
declare alvo uuid;
begin
  if tg_table_name = 'achados' then alvo := new.id; else alvo := old.achado_id; end if;
  -- Trava o achado para duas retiradas ao mesmo tempo não o deixarem vazio.
  perform 1 from public.achados a
  where a.user_id = coalesce(new.user_id, old.user_id) and a.id = alvo
    and exists (select 1 from public.diagnosticos d where d.user_id = a.user_id and d.id = a.diagnostico_id)
  for update of a;
  if found and not exists (
    select 1 from public.evidencias e where e.user_id = coalesce(new.user_id, old.user_id) and e.achado_id = alvo
  ) then
    raise exception 'O achado precisa ter pelo menos uma evidência.';
  end if;
  return null;
end $$;
revoke all on function public.exigir_evidencia() from public, anon, authenticated;
create trigger exigir_evidencia after insert on public.achados
  for each row execute function public.exigir_evidencia();
create trigger exigir_evidencia after delete on public.evidencias
  for each row execute function public.exigir_evidencia();

-- A causa é exigida antes da primeira ação e não pode ser apagada enquanto houver ações.
create function public.exigir_causa()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'acoes' then
    perform 1 from public.achados a
    where a.user_id = new.user_id and a.id = new.achado_id and a.causa is null for share;
    if found then
      raise exception 'Defina a causa do achado antes de criar uma ação.';
    end if;
  elsif new.causa is null and exists (
    select 1 from public.acoes x where x.user_id = new.user_id and x.achado_id = new.id
  ) then
    raise exception 'Este achado tem ações. A causa não pode ficar em branco.';
  end if;
  return new;
end $$;
revoke all on function public.exigir_causa() from public, anon, authenticated;
create trigger exigir_causa before insert on public.acoes
  for each row execute function public.exigir_causa();
create trigger exigir_causa before update of causa on public.achados
  for each row execute function public.exigir_causa();

create trigger tocar before update on public.achados
  for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.acoes
  for each row execute function public.tocar_atualizado_em();

-- Cria o achado e as evidências juntos: ou grava tudo, ou nada. Roda com as permissões de quem chama.
create function public.criar_achado(
  p_id uuid, p_diagnostico_id uuid, p_titulo text, p_area text, p_causa text, p_custo_mensal numeric,
  p_impacto smallint, p_esforco smallint, p_respostas uuid[], p_observacoes uuid[]
)
returns void language sql security invoker set search_path = '' as $$
  with achado as (
    insert into public.achados (id, diagnostico_id, titulo, area, causa, custo_mensal, impacto, esforco)
    values (p_id, p_diagnostico_id, p_titulo, p_area, p_causa, p_custo_mensal, p_impacto, p_esforco)
  )
  insert into public.evidencias (achado_id, diagnostico_id, resposta_id, observacao_id)
  select p_id, p_diagnostico_id, r, null from unnest(p_respostas) r
  union all
  select p_id, p_diagnostico_id, null, o from unnest(p_observacoes) o;
$$;
revoke all on function public.criar_achado(uuid, uuid, text, text, text, numeric, smallint, smallint, uuid[], uuid[]) from public, anon;
grant execute on function public.criar_achado(uuid, uuid, text, text, text, numeric, smallint, smallint, uuid[], uuid[]) to authenticated;

alter table public.achados enable row level security;
create policy "dono le" on public.achados for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.achados for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.achados for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.achados for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.evidencias enable row level security;
create policy "dono le" on public.evidencias for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.evidencias for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.evidencias for delete to authenticated using ((select auth.uid()) = user_id);

alter table public.acoes enable row level security;
create policy "dono le" on public.acoes for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.acoes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.acoes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.acoes for delete to authenticated using ((select auth.uid()) = user_id);

-- Só as colunas que a tela altera. Achado, evidência e ação não mudam de dono nem de diagnóstico.
revoke all on public.achados, public.evidencias, public.acoes from anon, authenticated;
grant select, delete on public.achados, public.evidencias, public.acoes to authenticated;
grant insert (id, diagnostico_id, titulo, area, causa, custo_mensal, impacto, esforco),
  update (titulo, area, causa, custo_mensal, impacto, esforco, situacao) on public.achados to authenticated;
grant insert (id, achado_id, diagnostico_id, resposta_id, observacao_id) on public.evidencias to authenticated;
grant insert (id, achado_id, o_que, por_que, responsavel, prazo, situacao),
  update (o_que, por_que, responsavel, prazo, situacao) on public.acoes to authenticated;
```

### Como desfazer

Apaga todos os achados, evidências e ações.

```sql
drop function public.criar_achado(uuid, uuid, text, text, text, numeric, smallint, smallint, uuid[], uuid[]);
drop table public.acoes;
drop table public.evidencias;
drop table public.achados;
drop function public.exigir_causa();
drop function public.exigir_evidencia();
drop function public.conferir_evidencia();
alter table public.observacoes drop constraint observacoes_no_diagnostico;
```

## Pontos para as próximas etapas

- **Catálogo sem identificador (etapa 5).** Os itens de escopo são textos dentro de um JSON. Renomear um item no Orçamento quebraria a ligação com as perguntas. Também não existe item "inativo": ele só some da lista.
- **Catálogo junto com horas e preços (etapa 5).** Os itens ficam no mesmo registro das horas e valores. Uma visão no banco deve entregar ao Diagnóstico só categoria e item.
- **Backup (etapa 6).** A cópia semanal do Orçamento lista as tabelas uma a uma e não incluirá os diagnósticos.
- **Fotos na exclusão (etapa 6).** Excluir um diagnóstico apaga as observações, mas não os arquivos das fotos. A exclusão dos dados de um cliente precisa apagar os arquivos primeiro.

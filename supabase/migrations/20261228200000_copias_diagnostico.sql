-- Diagnóstico: cópias de segurança próprias, separadas das cópias da gestão.
-- Só cria objetos novos; não altera tabelas nem registros existentes.
-- Ao mudar as colunas das tabelas do Diagnóstico, conferir se as cópias antigas ainda podem ser restauradas.

create table public.copias_diagnostico (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id bigint generated always as identity,
  criado_em timestamptz not null default now(),
  origem text not null check (origem in ('semanal', 'manual')),
  resumo jsonb not null, -- lista curta, para a tela não precisar baixar a cópia inteira
  dados jsonb not null,  -- uma entrada por diagnóstico, com tudo o que é dele, menos as fotos
  primary key (user_id, id)
);
create index copias_diagnostico_recentes on public.copias_diagnostico (user_id, criado_em desc);

-- O app só lê e apaga. As cópias são feitas pelas funções abaixo, para o conteúdo ser sempre o do banco.
alter table public.copias_diagnostico enable row level security;
create policy "dono le" on public.copias_diagnostico for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono apaga" on public.copias_diagnostico for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.copias_diagnostico from anon, authenticated;
grant select, delete on public.copias_diagnostico to authenticated;

-- Grava uma cópia da conta e mantém só as 12 mais recentes. Sem diagnósticos, não faz nada:
-- uma cópia vazia tomaria o lugar de uma boa.
create function privado.copiar_diagnosticos(u uuid, p_origem text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nova bigint;
begin
  insert into public.copias_diagnostico (user_id, origem, resumo, dados)
  select u, p_origem,
    jsonb_agg(jsonb_build_object(
      'id', d.id, 'cliente_id', d.cliente_id, 'cliente_nome', d.cliente_nome, 'tipo', d.tipo, 'data', d.data,
      'nome', (select m.nome from public.medicoes m where m.user_id = u and m.diagnostico_id = d.id order by m.criado_em desc limit 1)
    ) order by d.criado_em),
    jsonb_agg(jsonb_build_object(
      'diagnostico', to_jsonb(d) - 'user_id',
      'medicoes', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.medicoes x where x.user_id = u and x.diagnostico_id = d.id),
      'respostas', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.respostas x
        join public.medicoes m on m.user_id = x.user_id and m.id = x.medicao_id where m.user_id = u and m.diagnostico_id = d.id),
      'notas_consultor', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.notas_consultor x
        join public.medicoes m on m.user_id = x.user_id and m.id = x.medicao_id where m.user_id = u and m.diagnostico_id = d.id),
      'observacoes', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.observacoes x where x.user_id = u and x.diagnostico_id = d.id),
      'achados', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.achados x where x.user_id = u and x.diagnostico_id = d.id),
      'evidencias', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.evidencias x where x.user_id = u and x.diagnostico_id = d.id),
      'acoes', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.acoes x where x.user_id = u and x.diagnostico_id = d.id)
    ) order by d.criado_em)
  from public.diagnosticos d
  where d.user_id = u
  having count(*) > 0
  returning id into nova;

  if nova is not null then
    delete from public.copias_diagnostico c
    where c.user_id = u
      and c.id not in (select k.id from public.copias_diagnostico k where k.user_id = u order by k.criado_em desc, k.id desc limit 12);
  end if;
  return nova;
end $$;
revoke all on function privado.copiar_diagnosticos(uuid, text) from public, anon, authenticated;

create function privado.copiar_diagnosticos_de_todos()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.copiar_diagnosticos(c.user_id, 'semanal')
  from (select distinct d.user_id from public.diagnosticos d) c;
end $$;
revoke all on function privado.copiar_diagnosticos_de_todos() from public, anon, authenticated;

-- As três funções abaixo são chamadas pelo app. Rodam com permissão própria, sempre limitadas à conta de quem chama.

-- Botão "Guardar agora".
create function public.guardar_copia_diagnostico()
returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); nova bigint;
begin
  if u is null then
    raise exception 'Entre na sua conta de novo.';
  end if;
  nova := privado.copiar_diagnosticos(u, 'manual');
  if nova is null then
    raise exception 'Não há diagnósticos para guardar.';
  end if;
  return nova;
end $$;

-- Traz de volta um diagnóstico que não existe mais, igual ao da cópia. Nunca altera um que exista.
-- Devolve quantas fotos não puderam voltar, porque o arquivo foi apagado.
create function public.restaurar_diagnostico(p_copia bigint, p_diagnostico uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  dono jsonb := jsonb_build_object('user_id', u);
  item jsonb;
  t text;
  tabelas constant text[] := array['medicoes', 'respostas', 'notas_consultor', 'observacoes', 'achados', 'evidencias', 'acoes'];
  sem_foto integer;
begin
  if u is null then
    raise exception 'Entre na sua conta de novo.';
  end if;
  select e into item
  from public.copias_diagnostico c, jsonb_array_elements(c.dados) e
  where c.user_id = u and c.id = p_copia and e -> 'diagnostico' ->> 'id' = p_diagnostico::text;
  if item is null then
    raise exception 'Este diagnóstico não está mais nesta cópia. Atualize a página.';
  end if;

  -- Os gatilhos valem para o uso normal: copiariam as perguntas de novo e recusariam respostas já concluídas.
  -- Ficam desligados só dentro desta operação, com as tabelas reservadas; se algo falhar, tudo é desfeito.
  -- As chaves e as conferências das colunas continuam valendo.
  lock table public.diagnosticos, public.medicoes, public.respostas, public.notas_consultor,
    public.observacoes, public.achados, public.evidencias, public.acoes in share row exclusive mode;
  if exists (select 1 from public.diagnosticos d where d.user_id = u and d.id = p_diagnostico) then
    raise exception 'Este diagnóstico já existe e não foi alterado.';
  end if;
  foreach t in array array_prepend('diagnosticos', tabelas) loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;

  insert into public.diagnosticos
  select (jsonb_populate_record(null::public.diagnosticos, (item -> 'diagnostico') || dono)).*;
  foreach t in array tabelas loop
    execute format('insert into public.%1$I select (jsonb_populate_record(null::public.%1$I, e || $2)).* from jsonb_array_elements($1) e', t)
    using item -> t, dono;
  end loop;

  update public.observacoes o set foto_caminho = null
  where o.user_id = u and o.diagnostico_id = p_diagnostico and o.foto_caminho is not null
    and not exists (select 1 from storage.objects f where f.bucket_id = 'observacoes' and f.name = o.foto_caminho);
  get diagnostics sem_foto = row_count;

  -- Faz agora as conferências que ficariam para o fim, antes de religar os gatilhos.
  set constraints all immediate;
  foreach t in array array_prepend('diagnosticos', tabelas) loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
  return sem_foto;
end $$;

-- Para a exclusão definitiva de uma empresa: tira os diagnósticos dela de todas as cópias.
create function public.apagar_empresa_das_copias(p_cliente text)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then
    raise exception 'Entre na sua conta de novo.';
  end if;
  update public.copias_diagnostico c set
    resumo = (select coalesce(jsonb_agg(e order by n), '[]') from jsonb_array_elements(c.resumo) with ordinality x(e, n) where e ->> 'cliente_id' <> p_cliente),
    dados = (select coalesce(jsonb_agg(e order by n), '[]') from jsonb_array_elements(c.dados) with ordinality x(e, n) where e -> 'diagnostico' ->> 'cliente_id' <> p_cliente)
  where c.user_id = u and c.resumo @> jsonb_build_array(jsonb_build_object('cliente_id', p_cliente));
  delete from public.copias_diagnostico c where c.user_id = u and c.resumo = '[]';
end $$;

revoke all on function public.guardar_copia_diagnostico(), public.restaurar_diagnostico(bigint, uuid), public.apagar_empresa_das_copias(text)
  from public, anon, authenticated;
grant execute on function public.guardar_copia_diagnostico(), public.restaurar_diagnostico(bigint, uuid), public.apagar_empresa_das_copias(text)
  to authenticated;

-- Toda segunda, às 3h de Brasília, como a da gestão, mas em tarefa separada: uma falha não atrapalha a outra.
select cron.schedule('yb-copia-diagnostico', '0 6 * * 1', 'select privado.copiar_diagnosticos_de_todos()');

-- Primeira cópia já ao aplicar.
select privado.copiar_diagnosticos_de_todos();

-- Consultoria: causas possíveis de um achado, para o diagrama de Ishikawa.
-- A causa principal continua no campo `causa` do achado. Nenhum registro existente muda.

create table public.causas_possiveis (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  achado_id uuid not null,
  categoria text not null check (categoria in ('metodo', 'pessoas', 'maquinas', 'materiais', 'medicao', 'ambiente')),
  texto text not null check (btrim(texto) <> '' and char_length(texto) <= 120), -- curto, para caber no diagrama
  criado_em timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, achado_id) references public.achados (user_id, id) on delete cascade
);
create index causas_possiveis_achado on public.causas_possiveis (user_id, achado_id);

alter table public.causas_possiveis enable row level security;
create policy "dono le" on public.causas_possiveis for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria" on public.causas_possiveis for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera" on public.causas_possiveis for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "dono apaga" on public.causas_possiveis for delete to authenticated using ((select auth.uid()) = user_id);

-- A causa não muda de dono nem de achado.
revoke all on public.causas_possiveis from anon, authenticated;
grant select, delete on public.causas_possiveis to authenticated;
grant insert (id, achado_id, categoria, texto), update (categoria, texto) on public.causas_possiveis to authenticated;

-- Cópias de segurança: as duas funções passam a incluir a tabela nova; o resto delas não muda.
-- Cópias antigas, sem essas causas, continuam podendo ser restauradas.
create or replace function privado.copiar_diagnosticos(u uuid, p_origem text)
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
      'acoes', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.acoes x where x.user_id = u and x.diagnostico_id = d.id),
      'causas_possiveis', (select coalesce(jsonb_agg(to_jsonb(x) - 'user_id'), '[]') from public.causas_possiveis x
        join public.achados a on a.user_id = x.user_id and a.id = x.achado_id where a.user_id = u and a.diagnostico_id = d.id)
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

create or replace function public.restaurar_diagnostico(p_copia bigint, p_diagnostico uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  dono jsonb := jsonb_build_object('user_id', u);
  item jsonb;
  t text;
  tabelas constant text[] := array['medicoes', 'respostas', 'notas_consultor', 'observacoes', 'achados', 'evidencias', 'acoes', 'causas_possiveis'];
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
    public.observacoes, public.achados, public.evidencias, public.acoes, public.causas_possiveis in share row exclusive mode;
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

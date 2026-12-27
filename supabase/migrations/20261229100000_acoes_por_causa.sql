-- Consultoria: a causa deixa de ser exigida para criar ações, e uma ação pode apontar a causa de onde veio.
-- Nenhuma ação existente muda. A versão do site de antes desta mudança continua funcionando.

drop trigger exigir_causa on public.acoes;
drop trigger exigir_causa on public.achados;
drop function public.exigir_causa();

-- Permite à ação conferir que a causa é do mesmo achado.
alter table public.causas_possiveis add constraint causas_possiveis_no_achado unique (user_id, id, achado_id);

alter table public.acoes
  add column causa_id uuid, -- opcional; só para ações de um achado
  add constraint acoes_causa_do_achado check (causa_id is null or achado_id is not null),
  -- Excluir a causa só desfaz a ligação: a ação continua no achado.
  add constraint acoes_causa_fkey foreign key (user_id, causa_id, achado_id)
    references public.causas_possiveis (user_id, id, achado_id) on delete set null (causa_id);
create index acoes_causa on public.acoes (user_id, causa_id);

-- Ao contrário da origem, a causa pode ser escolhida ou trocada depois.
grant insert (causa_id), update (causa_id) on public.acoes to authenticated;

-- Restauração: as causas voltam antes das ações, que agora apontam para elas. O resto da função não muda.
-- A cópia já guarda a coluna nova sozinha, e as cópias antigas continuam podendo ser restauradas.
create or replace function public.restaurar_diagnostico(p_copia bigint, p_diagnostico uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  dono jsonb := jsonb_build_object('user_id', u);
  item jsonb;
  t text;
  tabelas constant text[] := array['medicoes', 'respostas', 'notas_consultor', 'observacoes', 'achados', 'evidencias', 'causas_possiveis', 'acoes'];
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

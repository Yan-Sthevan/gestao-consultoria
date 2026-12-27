-- Diagnóstico: ação criada direto de uma resposta ou de uma observação. O achado passa a ser opcional.
-- A versão do site que só conhece ações de achados continua funcionando depois desta mudança.

alter table public.acoes
  alter column achado_id drop not null,
  add column diagnostico_id uuid, -- preenchido pelo gatilho, a partir da origem
  add column resposta_id uuid,
  add column observacao_id uuid;

update public.acoes x set diagnostico_id = a.diagnostico_id
from public.achados a where a.user_id = x.user_id and a.id = x.achado_id;

alter table public.acoes
  alter column diagnostico_id set not null,
  add constraint acoes_uma_origem check (num_nonnulls(achado_id, resposta_id, observacao_id) = 1),
  add constraint acoes_diagnostico_fkey foreign key (user_id, diagnostico_id)
    references public.diagnosticos (user_id, id) on delete cascade,
  add constraint acoes_resposta_fkey foreign key (user_id, resposta_id)
    references public.respostas (user_id, id) on delete cascade,
  -- Sem cascata: excluir uma observação não pode apagar ações sem aviso.
  add constraint acoes_observacao_fkey foreign key (user_id, observacao_id, diagnostico_id)
    references public.observacoes (user_id, id, diagnostico_id);
create index acoes_diagnostico on public.acoes (user_id, diagnostico_id);
create index acoes_resposta on public.acoes (user_id, resposta_id);
create index acoes_observacao on public.acoes (user_id, observacao_id);

-- A ação pertence ao diagnóstico da sua origem. A resposta precisa estar como "Não" ou "Parcial" ao criar;
-- se mudar depois, a ação continua.
create function public.conferir_origem_acao()
returns trigger language plpgsql set search_path = '' as $$
declare r text;
begin
  if num_nonnulls(new.achado_id, new.resposta_id, new.observacao_id) <> 1 then
    raise exception 'A ação precisa vir de uma resposta, de uma observação ou de um achado.';
  end if;
  if new.achado_id is not null then
    select a.diagnostico_id into new.diagnostico_id
    from public.achados a where a.user_id = new.user_id and a.id = new.achado_id;
  elsif new.observacao_id is not null then
    select o.diagnostico_id into new.diagnostico_id
    from public.observacoes o where o.user_id = new.user_id and o.id = new.observacao_id;
  else
    select m.diagnostico_id, x.resposta into new.diagnostico_id, r
    from public.respostas x
    join public.medicoes m on m.user_id = x.user_id and m.id = x.medicao_id
    where x.user_id = new.user_id and x.id = new.resposta_id;
    if found and (r is null or r not in ('nao', 'parcial')) then
      raise exception 'Só respostas "Não" ou "Parcial" podem gerar uma ação.';
    end if;
  end if;
  if new.diagnostico_id is null then
    raise exception 'A origem desta ação não existe mais. Atualize a página.';
  end if;
  return new;
end $$;
revoke all on function public.conferir_origem_acao() from public, anon, authenticated;
create trigger conferir_origem before insert on public.acoes
  for each row execute function public.conferir_origem_acao();

-- A origem é escolhida ao criar e não muda. O diagnóstico não é informado pela tela.
grant insert (resposta_id, observacao_id) on public.acoes to authenticated;

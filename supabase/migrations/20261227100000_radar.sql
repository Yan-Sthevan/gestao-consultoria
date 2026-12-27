-- App de Diagnóstico: Radar de Maturidade (perguntas, medições, respostas e notas do consultor).

-- Peso da nota do consultor: 0.1 = 10%.
alter table public.diagnosticos
  add column peso_consultor numeric(4,3) not null default 0.1 check (peso_consultor between 0 and 1);

-- Modelo de perguntas. As áreas usam os mesmos códigos do catálogo de escopo.
create table public.radar_perguntas (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  area text not null check (area in ('estrategia', 'financeiro', 'pessoas', 'comercial', 'marketing', 'operacoes', 'compras', 'tecnologia', 'governanca')),
  ordem integer not null,
  texto text not null,
  como_comprovar text not null default '',
  ativa boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, texto)
);

create table public.medicoes (
  user_id uuid not null default auth.uid(),
  id uuid not null default gen_random_uuid(),
  diagnostico_id uuid not null,
  nome text not null check (btrim(nome) <> ''),
  data date not null,
  situacao text not null default 'em_andamento' check (situacao in ('em_andamento', 'concluida')),
  peso_consultor numeric(4,3), -- cópia feita ao concluir
  concluida_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, diagnostico_id) references public.diagnosticos (user_id, id) on delete cascade
);
create index medicoes_diagnostico on public.medicoes (user_id, diagnostico_id);
-- Só uma medição aberta por diagnóstico.
create unique index medicoes_uma_aberta on public.medicoes (user_id, diagnostico_id) where situacao = 'em_andamento';

-- Uma linha por pergunta, com a cópia do texto do momento em que a medição foi criada.
create table public.respostas (
  user_id uuid not null,
  id uuid not null default gen_random_uuid(),
  medicao_id uuid not null,
  pergunta_id uuid not null,
  area text not null check (area in ('estrategia', 'financeiro', 'pessoas', 'comercial', 'marketing', 'operacoes', 'compras', 'tecnologia', 'governanca')),
  ordem integer not null,
  texto text not null,
  como_comprovar text not null,
  resposta text check (resposta in ('sim', 'parcial', 'nao', 'nao_se_aplica')), -- nulo = sem resposta
  atualizado_em timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, medicao_id, pergunta_id),
  foreign key (user_id, medicao_id) references public.medicoes (user_id, id) on delete cascade,
  -- Conferida só no fim da operação, para a exclusão de uma conta não ser bloqueada.
  foreign key (user_id, pergunta_id) references public.radar_perguntas (user_id, id) deferrable initially deferred
);
create index respostas_pergunta on public.respostas (user_id, pergunta_id);

create table public.notas_consultor (
  user_id uuid not null default auth.uid(),
  medicao_id uuid not null,
  area text not null check (area in ('estrategia', 'financeiro', 'pessoas', 'comercial', 'marketing', 'operacoes', 'compras', 'tecnologia', 'governanca')),
  nota numeric(3,1) not null check (nota between 0 and 10),
  atualizado_em timestamptz not null default now(),
  primary key (user_id, medicao_id, area),
  foreign key (user_id, medicao_id) references public.medicoes (user_id, id) on delete cascade
);

-- Ao criar a medição, copia as perguntas ativas do modelo.
-- Roda com permissão própria porque o app não pode inserir respostas diretamente.
create function privado.copiar_perguntas()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.respostas (user_id, medicao_id, pergunta_id, area, ordem, texto, como_comprovar)
  select p.user_id, new.id, p.id, p.area, p.ordem, p.texto, p.como_comprovar
  from public.radar_perguntas p
  where p.user_id = new.user_id and p.ativa;
  if not found then
    raise exception 'O modelo de perguntas está vazio.';
  end if;
  return null;
end $$;
revoke all on function privado.copiar_perguntas() from public, anon, authenticated;
create trigger copiar_perguntas after insert on public.medicoes
  for each row execute function privado.copiar_perguntas();

-- Medição concluída não muda. Ao concluir, guarda o peso do consultor em vigor.
create function public.proteger_medicao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.situacao = 'concluida' then
    raise exception 'Esta medição já foi concluída e não pode ser alterada.';
  end if;
  if new.situacao = 'concluida' then
    select d.peso_consultor into strict new.peso_consultor
    from public.diagnosticos d
    where d.user_id = new.user_id and d.id = new.diagnostico_id;
    new.concluida_em := now();
  end if;
  return new;
end $$;
revoke all on function public.proteger_medicao() from public, anon, authenticated;
create trigger proteger before update on public.medicoes
  for each row execute function public.proteger_medicao();

-- Respostas e notas seguem a mesma regra. O "for share" espera uma conclusão que esteja em curso.
-- Na exclusão do diagnóstico inteiro, a medição já não existe e a exclusão segue.
create function public.proteger_itens_medicao()
returns trigger language plpgsql set search_path = '' as $$
declare s text;
begin
  if tg_op <> 'INSERT' then
    select m.situacao into s from public.medicoes m
    where m.user_id = old.user_id and m.id = old.medicao_id for share;
    if s = 'concluida' then
      raise exception 'Esta medição já foi concluída e não pode ser alterada.';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  select m.situacao into s from public.medicoes m
  where m.user_id = new.user_id and m.id = new.medicao_id for share;
  if s = 'concluida' then
    raise exception 'Esta medição já foi concluída e não pode ser alterada.';
  end if;
  new.atualizado_em := now();
  return new;
end $$;
revoke all on function public.proteger_itens_medicao() from public, anon, authenticated;
create trigger proteger before insert or update or delete on public.respostas
  for each row execute function public.proteger_itens_medicao();
create trigger proteger before insert or update or delete on public.notas_consultor
  for each row execute function public.proteger_itens_medicao();

create trigger tocar before update on public.radar_perguntas
  for each row execute function public.tocar_atualizado_em();
create trigger tocar before update on public.medicoes
  for each row execute function public.tocar_atualizado_em();

-- Acesso: cada conta só vê o que é seu, e só com as operações que o app usa.
do $$
declare t text;
begin
  foreach t in array array['radar_perguntas', 'medicoes', 'respostas', 'notas_consultor'] loop
    execute format($f$
      alter table public.%1$I enable row level security;
      create policy "dono le" on public.%1$I for select to authenticated using ((select auth.uid()) = user_id);
      revoke all on public.%1$I from anon, authenticated;
      grant select on public.%1$I to authenticated;
    $f$, t);
  end loop;
  foreach t in array array['medicoes', 'notas_consultor'] loop
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
  end loop;
  foreach t in array array['medicoes', 'respostas', 'notas_consultor'] loop
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
create policy "dono apaga" on public.notas_consultor for delete to authenticated using ((select auth.uid()) = user_id);

grant insert (diagnostico_id, nome, data), update (nome, data, situacao) on public.medicoes to authenticated;
grant update (resposta) on public.respostas to authenticated;
grant insert (medicao_id, area, nota), update (medicao_id, area, nota), delete on public.notas_consultor to authenticated;

-- As 60 perguntas da planilha, para cada conta existente.
insert into public.radar_perguntas (user_id, area, ordem, texto, como_comprovar)
select u.id, p.area, p.ordem, p.texto, p.como_comprovar
from auth.users u
cross join (values
  ('estrategia', 1, 'Possui metas anuais escritas?', 'Documento com metas, prazos e responsáveis'),
  ('estrategia', 2, 'Possui planejamento estratégico atualizado?', 'Plano revisado nos últimos 12 meses'),
  ('estrategia', 3, 'Os líderes conhecem as metas da sua área?', 'Perguntar a dois líderes'),
  ('estrategia', 4, 'Possui indicadores acompanhados todo mês?', 'Painel ou relatório do último mês'),
  ('estrategia', 5, 'Acompanha os principais concorrentes?', 'Comparativo de preço, oferta ou posicionamento'),
  ('estrategia', 6, 'Possui orçamento anual?', 'Orçamento comparado com o realizado'),
  ('financeiro', 1, 'Possui DRE mensal?', 'DRE dos últimos três meses'),
  ('financeiro', 2, 'Possui fluxo de caixa projetado?', 'Projeção dos próximos 90 dias'),
  ('financeiro', 3, 'Faz conciliação bancária com frequência?', 'Última conciliação feita'),
  ('financeiro', 4, 'As contas do dono são separadas das da empresa?', 'Extrato de um mês'),
  ('financeiro', 5, 'Possui pró-labore definido?', 'Valor fixo registrado'),
  ('financeiro', 6, 'Conhece a margem de cada produto ou serviço?', 'Planilha ou relatório de custos'),
  ('financeiro', 7, 'Conhece o ponto de equilíbrio?', 'Cálculo atualizado'),
  ('financeiro', 8, 'Controla a inadimplência?', 'Lista de vencidos e rotina de cobrança'),
  ('financeiro', 9, 'Possui controle de contas a pagar e a receber?', 'Relatório com vencimentos'),
  ('pessoas', 1, 'Possui organograma?', 'Organograma atual e conhecido'),
  ('pessoas', 2, 'Possui descrição dos cargos?', 'Descrições escritas'),
  ('pessoas', 3, 'Possui política salarial ou plano de cargos?', 'Faixas ou critérios definidos'),
  ('pessoas', 4, 'Possui regimento interno?', 'Documento entregue à equipe'),
  ('pessoas', 5, 'Possui processo de contratação definido?', 'Etapas e critérios da última vaga'),
  ('pessoas', 6, 'Possui integração para novos funcionários?', 'Roteiro usado na última admissão'),
  ('pessoas', 7, 'Possui plano de treinamento?', 'Treinamentos feitos no ano'),
  ('pessoas', 8, 'Faz avaliação ou conversa de retorno periódica?', 'Registro das últimas conversas'),
  ('pessoas', 9, 'Mede rotatividade e faltas?', 'Números dos últimos meses'),
  ('pessoas', 10, 'Mede o clima da equipe?', 'Última pesquisa e ações tomadas'),
  ('comercial', 1, 'Possui política comercial?', 'Documento com regras de preço, prazo e desconto'),
  ('comercial', 2, 'Possui política de comissão escrita?', 'Documento conhecido pelos vendedores'),
  ('comercial', 3, 'Possui metas de venda por vendedor?', 'Metas do mês atual'),
  ('comercial', 4, 'Registra os orçamentos em um único lugar?', 'CRM ou controle único'),
  ('comercial', 5, 'Mede a taxa de conversão?', 'Taxa dos últimos três meses'),
  ('comercial', 6, 'Possui rotina de retorno dos orçamentos?', 'Histórico de cinco orçamentos'),
  ('comercial', 7, 'Registra o motivo das vendas perdidas?', 'Registro dos últimos casos'),
  ('comercial', 8, 'Possui processo de venda definido?', 'Etapas escritas, do contato ao fechamento'),
  ('comercial', 9, 'Possui ação para clientes inativos?', 'Lista de inativos e contatos feitos'),
  ('marketing', 1, 'Possui público-alvo definido?', 'Descrição do cliente ideal'),
  ('marketing', 2, 'Mede a satisfação dos clientes?', 'Pesquisa ou registro de avaliações'),
  ('operacoes', 1, 'Possui processos principais documentados?', 'Procedimentos ou fluxos escritos'),
  ('operacoes', 2, 'Possui programação semanal do trabalho?', 'Programação da semana atual'),
  ('operacoes', 3, 'Conhece a capacidade de produção ou atendimento?', 'Capacidade por equipe ou etapa'),
  ('operacoes', 4, 'Mede as entregas no prazo?', 'Percentual do último mês'),
  ('operacoes', 5, 'Registra erros e retrabalho?', 'Registro com causa e custo'),
  ('operacoes', 6, 'Possui conferência de qualidade antes da entrega?', 'Lista de conferência em uso'),
  ('operacoes', 7, 'Possui manutenção preventiva?', 'Calendário e registros'),
  ('operacoes', 8, 'O local é organizado e sinalizado?', 'Visita ao setor'),
  ('compras', 1, 'Possui controle de estoque confiável?', 'Conferir cinco itens na prateleira'),
  ('compras', 2, 'Possui regra para compras e cotações?', 'Últimas três compras'),
  ('tecnologia', 1, 'Possui sistema de gestão?', 'Sistema em uso no dia a dia'),
  ('tecnologia', 2, 'O sistema é usado por todas as áreas?', 'Ver o uso em dois setores'),
  ('tecnologia', 3, 'Os sistemas trocam informações entre si?', 'Seguir um pedido do início ao fim'),
  ('tecnologia', 4, 'Os dados do sistema são confiáveis?', 'Comparar um relatório com a realidade'),
  ('tecnologia', 5, 'Possui cópia de segurança automática?', 'Data do último backup testado'),
  ('tecnologia', 6, 'Cada pessoa tem seu próprio acesso?', 'Lista de usuários'),
  ('tecnologia', 7, 'Possui regras de proteção de dados?', 'Práticas alinhadas à LGPD'),
  ('tecnologia', 8, 'Possui painel com os números principais?', 'Painel atualizado'),
  ('tecnologia', 9, 'Possui tarefas repetitivas automatizadas?', 'Exemplo em funcionamento'),
  ('tecnologia', 10, 'Possui suporte técnico definido?', 'Contrato ou responsável interno'),
  ('governanca', 1, 'Possui reunião fixa de resultados?', 'Agenda e ata das últimas reuniões'),
  ('governanca', 2, 'A empresa funciona sem o dono por 15 dias?', 'Como foi a última ausência'),
  ('governanca', 3, 'Possui acordo formal entre sócios ou plano de sucessão?', 'Acordo de sócios ou plano escrito'),
  ('governanca', 4, 'Possui regra de aprovação de despesas?', 'Limites e responsáveis definidos')
) as p (area, ordem, texto, como_comprovar);

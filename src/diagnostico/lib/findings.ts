import type { Cause } from './causes';
import { ANSWERS, type Answer, type Area } from './radar';
import type { Measurement } from './measurements';
import { supabase } from './supabase';

export const FINDING_STATUSES = { aberto: 'Aberto', em_tratamento: 'Em tratamento', resolvido: 'Resolvido' } as const;
export type FindingStatus = keyof typeof FINDING_STATUSES;

export const ACTION_STATUSES = { a_fazer: 'A fazer', em_andamento: 'Em andamento', concluida: 'Concluída' } as const;
export type ActionStatus = keyof typeof ACTION_STATUSES;

/** Origem de uma evidência: resposta do Radar ou observação. */
export type Source = { type: 'resposta' | 'observacao'; id: string };

export interface Evidence {
  id: string;
  resposta_id: string | null;
  observacao_id: string | null;
  observacoes: { area: Area; texto: string } | null;
}

/** Toda ação vem de um problema, de uma resposta ou de uma observação. */
export type ActionOrigin = Source | { type: 'achado'; id: string };

export interface ActionFields {
  o_que: string;
  por_que: string;
  responsavel: string | null;
  prazo: string | null;
  situacao: ActionStatus;
  /** Causa possível de onde veio. Só em ações de um problema. */
  causa_id?: string | null;
}
export interface Action extends ActionFields {
  id: string;
  achado_id: string | null;
  causa_id: string | null;
  resposta_id: string | null;
  observacao_id: string | null;
  observacoes: Evidence['observacoes'];
  criado_em: string;
}

export interface FindingFields {
  titulo: string;
  area: Area;
  causa: string | null;
  custo_mensal: number | null;
  impacto: number;
  esforco: number;
}
export interface Finding extends FindingFields {
  id: string;
  situacao: FindingStatus;
  criado_em: string;
  evidencias: Evidence[];
  /** Para o Ishikawa. A principal fica em `causa`. */
  causas_possiveis: Cause[];
  acoes: Action[];
}

/* Regras, sem banco nem tela. */

/** Só estas respostas podem virar evidência. */
export const isProblem = (answer: Answer | null) => answer === 'nao' || answer === 'parcial';

/** Maior impacto, depois menor esforço, depois o mais antigo. Resolvidos ficam no fim. */
export const sortFindings = <T extends Pick<Finding, 'situacao' | 'impacto' | 'esforco' | 'criado_em'>>(list: T[]): T[] =>
  [...list].sort(
    (a, b) =>
      Number(a.situacao === 'resolvido') - Number(b.situacao === 'resolvido') ||
      b.impacto - a.impacto ||
      a.esforco - b.esforco ||
      a.criado_em.localeCompare(b.criado_em),
  );

/** Prazo mais próximo primeiro; sem prazo depois; concluídas no fim. */
export const sortActions = <T extends Pick<Action, 'situacao' | 'prazo' | 'criado_em'>>(list: T[]): T[] =>
  [...list].sort(
    (a, b) =>
      Number(a.situacao === 'concluida') - Number(b.situacao === 'concluida') ||
      (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') ||
      a.criado_em.localeCompare(b.criado_em),
  );

/** Vence no fim do dia do prazo. `today` em AAAA-MM-DD. */
export const isLate = (action: Pick<Action, 'situacao' | 'prazo'>, today: string) =>
  action.situacao !== 'concluida' && action.prazo !== null && action.prazo < today;

/** Abertos ou em tratamento, já na ordem de prioridade. */
export const topFindings = (findings: Finding[], limit = 3) => sortFindings(findings.filter((f) => f.situacao !== 'resolvido')).slice(0, limit);

/** Não concluídas. O prazo mais antigo vem antes, então as atrasadas aparecem primeiro. */
export const nextActions = (actions: Action[], limit = 5) =>
  sortActions(actions.filter((a) => a.situacao !== 'concluida')).slice(0, limit);

export const sourceOf = (e: Pick<Evidence, 'resposta_id' | 'observacao_id'>): Source =>
  e.resposta_id ? { type: 'resposta', id: e.resposta_id } : { type: 'observacao', id: e.observacao_id! };

export const sameSource = (a: Source, b: Source) => a.type === b.type && a.id === b.id;

export const findingsOf = (findings: Finding[] | null, source: Source): Finding[] =>
  findings?.filter((f) => f.evidencias.some((e) => sameSource(sourceOf(e), source))) ?? [];

/** Ações criadas direto da resposta ou observação. */
export const actionsOf = (actions: Action[] | null, source: Source): Action[] =>
  actions?.filter((a) => !a.achado_id && sameSource(sourceOf(a), source)) ?? [];

/** Causa possível de onde a ação veio, se houver. */
export const causeOf = (action: Pick<Action, 'causa_id'>, finding?: Pick<Finding, 'causas_possiveis'>) => finding?.causas_possiveis.find((c) => c.id === action.causa_id);

/** Texto da evidência, ou da origem de uma ação sem problema. `review`: a resposta deixou de indicar um problema. */
export function describeEvidence(evidence: Pick<Evidence, 'resposta_id' | 'observacoes'>, measurements: Measurement[]): { origin: string; text: string; area?: Area; review: boolean } {
  if (evidence.observacoes) return { origin: 'Observação', text: evidence.observacoes.texto, area: evidence.observacoes.area, review: false };
  for (const m of measurements) {
    const q = m.respostas.find((r) => r.id === evidence.resposta_id);
    if (q) return { origin: `Radar: ${q.resposta ? ANSWERS[q.resposta] : 'Sem resposta'}`, text: q.texto, area: q.area, review: !isProblem(q.resposta) };
  }
  return { origin: 'Radar', text: 'Atualize a página para ver esta resposta.', review: false };
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/* Banco */

const COLUMNS =
  'id, titulo, area, causa, custo_mensal, impacto, esforco, situacao, criado_em, ' +
  'evidencias(id, resposta_id, observacao_id, criado_em, observacoes(area, texto)), causas_possiveis(id, categoria, texto)';
const ACTION_COLUMNS = 'id, achado_id, causa_id, resposta_id, observacao_id, o_que, por_que, responsavel, prazo, situacao, criado_em, observacoes(area, texto)';

export interface Plan {
  findings: Finding[];
  /** Todas, com ou sem problema. */
  actions: Action[];
}

export async function loadPlan(diagnosticId: string): Promise<Plan> {
  const [findings, actions] = await Promise.all([
    supabase
      .from('achados')
      .select(COLUMNS)
      .eq('diagnostico_id', diagnosticId)
      .order('criado_em', { referencedTable: 'evidencias' })
      .order('criado_em', { referencedTable: 'causas_possiveis' })
      .returns<Omit<Finding, 'acoes'>[]>(),
    supabase.from('acoes').select(ACTION_COLUMNS).eq('diagnostico_id', diagnosticId).returns<Action[]>(),
  ]);
  if (findings.error) throw findings.error;
  if (actions.error) throw actions.error;
  const sorted = sortActions(actions.data);
  return { findings: sortFindings(findings.data).map((f) => ({ ...f, acoes: sorted.filter((a) => a.achado_id === f.id) })), actions: sorted };
}

const ids = (sources: Source[], type: Source['type']) => sources.filter((s) => s.type === type).map((s) => s.id);

/** O id é escolhido na tela, para repetir o envio sem duplicar. */
export async function createFinding(id: string, diagnosticId: string, fields: FindingFields, sources: Source[]) {
  const { error } = await supabase.rpc('criar_achado', {
    p_id: id,
    p_diagnostico_id: diagnosticId,
    p_titulo: fields.titulo,
    p_area: fields.area,
    p_causa: fields.causa,
    p_custo_mensal: fields.custo_mensal,
    p_impacto: fields.impacto,
    p_esforco: fields.esforco,
    p_respostas: ids(sources, 'resposta'),
    p_observacoes: ids(sources, 'observacao'),
  });
  if (error?.code === '23505') {
    // A tentativa anterior foi gravada: iguala ao que está na tela agora.
    await updateFinding(id, fields);
    const existing = await addEvidence(id, diagnosticId, sources);
    const extra = existing.filter((e) => !sources.some((s) => sameSource(s, sourceOf(e)))).map((e) => e.id);
    if (extra.length) await removeEvidence(extra);
    return;
  }
  if (error) throw error;
}

export async function updateFinding(id: string, fields: Partial<FindingFields & { situacao: FindingStatus }>) {
  const { error } = await supabase.from('achados').update(fields).eq('id', id).select('id').single();
  if (error) throw error;
}

/** O banco apaga junto as ações e as ligações com evidências. */
export async function deleteFinding(id: string) {
  const { error } = await supabase.from('achados').delete().eq('id', id);
  if (error) throw error;
}

/** Inclui só o que ainda falta e devolve o que já havia. */
export async function addEvidence(findingId: string, diagnosticId: string, sources: Source[]) {
  const { data, error } = await supabase
    .from('evidencias')
    .select('id, resposta_id, observacao_id')
    .eq('achado_id', findingId)
    .returns<Pick<Evidence, 'id' | 'resposta_id' | 'observacao_id'>[]>();
  if (error) throw error;
  const missing = sources.filter((s) => !data.some((e) => sameSource(s, sourceOf(e))));
  if (missing.length) {
    const rows = missing.map((s) => ({
      achado_id: findingId,
      diagnostico_id: diagnosticId,
      resposta_id: s.type === 'resposta' ? s.id : null,
      observacao_id: s.type === 'observacao' ? s.id : null,
    }));
    const { error: failed } = await supabase.from('evidencias').insert(rows);
    if (failed) throw failed;
  }
  return data;
}

export async function removeEvidence(evidenceIds: string[]) {
  const { error } = await supabase.from('evidencias').delete().in('id', evidenceIds);
  if (error) throw error;
}

export async function createAction(id: string, origin: ActionOrigin, fields: ActionFields) {
  const column = `${origin.type}_id`;
  const row = { id, [column]: origin.id, ...fields };
  const { error } = await supabase.from('acoes').insert(row);
  if (error?.code !== '23505') {
    if (error) throw error;
    return;
  }
  // A tentativa anterior foi gravada: iguala ao que está na tela agora. A origem não muda no banco,
  // então, se foi trocada, a ação é refeita.
  const { data, error: failed } = await supabase.from('acoes').update(fields).eq('id', id).eq(column, origin.id).select('id').returns<{ id: string }[]>();
  if (failed) throw failed;
  if (data.length) return;
  await deleteAction(id);
  const { error: again } = await supabase.from('acoes').insert(row);
  if (again) throw again;
}

export async function updateAction(id: string, fields: Partial<ActionFields>) {
  const { error } = await supabase.from('acoes').update(fields).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function deleteAction(id: string) {
  const { error } = await supabase.from('acoes').delete().eq('id', id);
  if (error) throw error;
}

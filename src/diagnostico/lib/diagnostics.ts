import { listClients, type Client } from './clients';
import { finishMeasurement, measurementResult, newestFirst, SUMMARY_COLUMNS, type MeasurementSummary } from './measurements';
import type { RadarResult } from './radar';
import { supabase } from './supabase';

export const TYPES = {
  inicial: { label: 'Inicial', hint: 'Antes do contrato' },
  etapa_dois: { label: 'Etapa dois', hint: 'Cliente ativo, para propor uma nova fase' },
  revisao_contrato: { label: 'Revisão de contrato', hint: 'Compara o contratado com o necessário' },
} as const;
export type DiagnosticType = keyof typeof TYPES;

export const STATUSES = { em_andamento: 'Em andamento', concluido: 'Concluído' } as const;
export type DiagnosticStatus = keyof typeof STATUSES;

export interface DiagnosticRow {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  tipo: DiagnosticType;
  situacao: DiagnosticStatus;
  data: string;
  peso_consultor: number;
  criado_em: string;
}

export interface Diagnostic extends DiagnosticRow {
  clientName: string;
  /** O cliente foi excluído no Orçamento; o nome vem da cópia guardada. */
  clientMissing: boolean;
}

const COLUMNS = 'id, cliente_id, cliente_nome, tipo, situacao, data, peso_consultor, criado_em';

/** Usa o nome atual do cliente e, se ele não existir mais, a cópia do diagnóstico. */
export function withClientNames<T extends DiagnosticRow>(rows: T[], clients: Client[]): (T & Diagnostic)[] {
  const names = new Map(clients.map((c) => [c.id, c.name]));
  return rows.map((row) => ({
    ...row,
    clientName: names.get(row.cliente_id) ?? row.cliente_nome,
    clientMissing: !names.has(row.cliente_id),
  }));
}

type ListRow = DiagnosticRow & { medicoes: MeasurementSummary[] };

export interface DiagnosticSummary extends Diagnostic {
  name: string;
  /** `null` se o Radar ainda não foi começado. */
  result: RadarResult | null;
}

/** O nome fica junto das respostas. Sem Radar começado, usa o tipo. */
export const diagnosticName = (d: Pick<DiagnosticRow, 'tipo'>, measurement: { nome: string } | undefined) => measurement?.nome ?? TYPES[d.tipo].label;

/** Concluir trava as respostas. É essa trava que vale, e não o campo do diagnóstico. */
export const statusOf = (measurement: Pick<MeasurementSummary, 'situacao'> | undefined): DiagnosticStatus =>
  measurement?.situacao === 'concluida' ? 'concluido' : 'em_andamento';

export function summarize(row: Diagnostic & ListRow): DiagnosticSummary {
  const [measurement] = newestFirst(row.medicoes);
  return {
    ...row,
    name: diagnosticName(row, measurement),
    situacao: statusOf(measurement),
    result: measurement ? measurementResult(measurement, row.peso_consultor) : null,
  };
}

/** Todos, ou só os de um cliente. */
export async function listDiagnostics(clientId?: string): Promise<DiagnosticSummary[]> {
  const query = supabase.from('diagnosticos').select(`${COLUMNS}, medicoes(${SUMMARY_COLUMNS})`);
  const [rows, clients] = await Promise.all([(clientId === undefined ? query : query.eq('cliente_id', clientId)).returns<ListRow[]>(), listClients()]);
  if (rows.error) throw rows.error;
  return withClientNames(rows.data, clients).map(summarize);
}

export async function getDiagnostic(id: string): Promise<Diagnostic | null> {
  // Endereço digitado errado: evita o erro do banco por identificador inválido.
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const [row, clients] = await Promise.all([
    supabase.from('diagnosticos').select(COLUMNS).eq('id', id).maybeSingle<DiagnosticRow>(),
    listClients(),
  ]);
  if (row.error) throw row.error;
  return row.data ? withClientNames([row.data], clients)[0] : null;
}

/** Todos os diagnósticos de um cliente, mais recentes primeiro. */
export async function getDiagnosticsOf(clientId: string, clients: Client[]): Promise<Diagnostic[]> {
  const { data, error } = await supabase
    .from('diagnosticos')
    .select(COLUMNS)
    .eq('cliente_id', clientId)
    .order('data', { ascending: false })
    .returns<DiagnosticRow[]>();
  if (error) throw error;
  return withClientNames(data, clients);
}

/** Trava as respostas e a nota, sem volta. Observações, problemas e ações continuam editáveis. */
export async function finishDiagnostic(id: string, measurementId: string) {
  await finishMeasurement(measurementId);
  // Só mantém o campo do diagnóstico em dia. Se falhar, a conclusão já vale: ver `statusOf`.
  await supabase.from('diagnosticos').update({ situacao: 'concluido' }).eq('id', id);
}

/** O id é escolhido na tela, para repetir o envio sem duplicar. */
export async function createDiagnostic(input: { id: string; cliente_id: string; tipo: DiagnosticType; data: string }) {
  const { error } = await supabase.from('diagnosticos').insert(input);
  if (error?.code === '23505') {
    const { id, ...fields } = input;
    const { error: failed } = await supabase.from('diagnosticos').update(fields).eq('id', id).select('id').single();
    if (failed) throw failed;
  } else if (error) throw error;
}

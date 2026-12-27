import { listClients, type Client } from './clients';
import { measurementResult, newestFirst, SUMMARY_COLUMNS, type MeasurementSummary } from './measurements';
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
}

export interface Diagnostic extends DiagnosticRow {
  clientName: string;
  /** O cliente foi excluído no Orçamento; o nome vem da cópia guardada. */
  clientMissing: boolean;
}

const COLUMNS = 'id, cliente_id, cliente_nome, tipo, situacao, data, peso_consultor';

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

/** Nota geral da medição mais recente. */
export function latestGrade(row: Pick<ListRow, 'medicoes' | 'peso_consultor'>): number | null {
  const [latest] = newestFirst(row.medicoes);
  return latest ? measurementResult(latest, row.peso_consultor).overall : null;
}

export async function listDiagnostics(): Promise<(Diagnostic & { grade: number | null })[]> {
  const [rows, clients] = await Promise.all([
    supabase
      .from('diagnosticos')
      .select(`${COLUMNS}, medicoes(${SUMMARY_COLUMNS})`)
      .order('data', { ascending: false })
      .order('criado_em', { ascending: false })
      .returns<ListRow[]>(),
    listClients(),
  ]);
  if (rows.error) throw rows.error;
  return withClientNames(rows.data, clients).map((d) => ({ ...d, grade: latestGrade(d) }));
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

/** Muda só o status: medições, achados e ações seguem as próprias regras. */
export async function saveStatus(id: string, situacao: DiagnosticStatus) {
  const { error } = await supabase.from('diagnosticos').update({ situacao }).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function createDiagnostic(input: { cliente_id: string; tipo: DiagnosticType; data: string }): Promise<string> {
  const { data, error } = await supabase.from('diagnosticos').insert(input).select('id').single<{ id: string }>();
  if (error) throw error;
  return data.id;
}

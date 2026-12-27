import type { DiagnosticType } from './diagnostics';
import { supabase } from './supabase';

export interface BackupItem {
  id: string;
  cliente_id: string;
  cliente_nome: string;
  tipo: DiagnosticType;
  data: string;
  nome: string | null;
}

export interface Backup {
  id: number;
  criado_em: string;
  origem: 'semanal' | 'manual';
  resumo: BackupItem[];
}

export interface BackupList {
  backups: Backup[];
  /** Diagnósticos que existem hoje. */
  existing: Set<string>;
}

/* Regras, sem banco nem tela. */

/** O que está na cópia e não existe mais: só isso pode ser restaurado. */
export const missingIn = (backup: Pick<Backup, 'resumo'>, existing: Set<string>) => backup.resumo.filter((d) => !existing.has(d.id));

/** Empresas presentes em alguma cópia, com o nome mais recente. As cópias chegam da mais nova para a mais antiga. */
export function companiesIn(backups: Pick<Backup, 'resumo'>[]) {
  const names = new Map<string, string>();
  for (const d of backups.flatMap((b) => b.resumo)) if (!names.has(d.cliente_id)) names.set(d.cliente_id, d.cliente_nome);
  return [...names].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/* Banco */

export async function loadBackups(): Promise<BackupList> {
  const [backups, diagnostics] = await Promise.all([
    supabase.from('copias_diagnostico').select('id, criado_em, origem, resumo').order('criado_em', { ascending: false }).returns<Backup[]>(),
    supabase.from('diagnosticos').select('id').returns<{ id: string }[]>(),
  ]);
  if (backups.error) throw backups.error;
  if (diagnostics.error) throw diagnostics.error;
  return { backups: backups.data, existing: new Set(diagnostics.data.map((d) => d.id)) };
}

export async function createBackup() {
  const { error } = await supabase.rpc('guardar_copia_diagnostico');
  if (error) throw error;
}

/** Devolve quantas fotos não voltaram, porque o arquivo já tinha sido apagado. */
export async function restoreDiagnostic(backupId: number, diagnosticId: string): Promise<number> {
  const { data, error } = await supabase.rpc('restaurar_diagnostico', { p_copia: backupId, p_diagnostico: diagnosticId });
  if (error) throw error;
  return data as number;
}

export async function removeCompanyFromBackups(clientId: string) {
  const { error } = await supabase.rpc('apagar_empresa_das_copias', { p_cliente: clientId });
  if (error) throw error;
}

export async function readBackup(id: number): Promise<string> {
  const { data, error } = await supabase.from('copias_diagnostico').select('dados').eq('id', id).single<{ dados: unknown }>();
  if (error) throw error;
  return JSON.stringify(data.dados, null, 2);
}

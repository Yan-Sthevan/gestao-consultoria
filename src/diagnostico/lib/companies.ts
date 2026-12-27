import type { DiagnosticSummary } from './diagnostics';
import type { Area } from './radar';

/* Visão por empresa. Sem tela nem banco, para poder ser testado. */

export interface Company {
  id: string;
  name: string;
  missing: boolean;
  /** Do mais recente para o mais antigo. */
  diagnostics: DiagnosticSummary[];
}

const newestFirst = (a: DiagnosticSummary, b: DiagnosticSummary) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em);

/** Empresas com diagnóstico, a de avaliação mais recente primeiro. */
export function groupByCompany(list: DiagnosticSummary[]): Company[] {
  const companies = new Map<string, Company>();
  for (const d of [...list].sort(newestFirst)) {
    const company = companies.get(d.cliente_id);
    if (company) company.diagnostics.push(d);
    else companies.set(d.cliente_id, { id: d.cliente_id, name: d.clientName, missing: d.clientMissing, diagnostics: [d] });
  }
  return [...companies.values()];
}

/** Com nota, do mais antigo para o mais recente. Os sem nenhuma nota ficam só na lista. */
export const evolution = (company: Company): DiagnosticSummary[] => company.diagnostics.filter((d) => overallOf(d) !== null).reverse();

export const overallOf = (d: DiagnosticSummary) => d.result?.overall ?? null;

/** Nota geral ou de uma área. */
export const gradeOf = (d: DiagnosticSummary, metric: Area | 'geral') =>
  metric === 'geral' ? overallOf(d) : (d.result?.areas.find((a) => a.area === metric)?.grade ?? null);

const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Sugestão para o nome: "Dezembro de 2026". */
export function suggestName(date: string): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time)) return '';
  const text = MONTH.format(time);
  return text[0].toUpperCase() + text.slice(1);
}

import type { DB } from './types';

/* Comparação entre duas versões dos dados: o que gravar e o que apagar no servidor.
   Sem dependências do navegador nem do Supabase, para poder ser testado. */

export const COLECOES = ['clientes', 'consultorias', 'encontros', 'pagamentos', 'orcamentos', 'cadernos', 'folhas'] as const;
/** Coleções da gestão (sem o caderno): as que "Começar do zero" apaga. */
export const COLECOES_GESTAO = ['clientes', 'consultorias', 'encontros', 'pagamentos', 'orcamentos'] as const;
export type Colecao = (typeof COLECOES)[number];
type Registro = { id: string };

/** Igualdade de conteúdo. Ignora a ordem das chaves (o jsonb do banco reordena) e chaves com valor undefined (o JSON as descarta). */
export function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((x, i) => iguais(x, b[i]));
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const ka = Object.keys(oa).filter((k) => oa[k] !== undefined);
  const kb = Object.keys(ob).filter((k) => ob[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => ob[k] !== undefined && iguais(oa[k], ob[k]));
}

export interface Mudancas {
  colecoes: Partial<Record<Colecao, { gravar: Registro[]; apagar: string[] }>>;
  config: boolean;
}

export function diferencas(antes: DB, depois: DB): Mudancas {
  const m: Mudancas = { colecoes: {}, config: false };
  for (const c of COLECOES) {
    if (antes[c] === depois[c]) continue;
    const a = new Map((antes[c] as Registro[]).map((r) => [r.id, r]));
    const ids = new Set<string>();
    const gravar: Registro[] = [];
    for (const r of depois[c] as Registro[]) {
      ids.add(r.id);
      const x = a.get(r.id);
      // mesmo objeto = não mudou (o Immer só troca o que foi alterado)
      if (x !== r && !iguais(x, r)) gravar.push(r);
    }
    const apagar = [...a.keys()].filter((id) => !ids.has(id));
    if (gravar.length || apagar.length) m.colecoes[c] = { gravar, apagar };
  }
  m.config = antes.exemplo !== depois.exemplo || !iguais(antes.config, depois.config);
  return m;
}

export const semMudancas = (m: Mudancas) => !m.config && Object.keys(m.colecoes).length === 0;

/** Aplica as mudanças `m` (tiradas de `de`) sobre outra versão: o que está em `m` vence. */
export function aplicar(m: Mudancas, sobre: DB, de: DB): DB {
  // cópia rasa: os registros nunca são alterados no lugar (o Immer faz cópia ao alterar)
  const out: DB = { ...sobre };
  for (const c of COLECOES) {
    const mc = m.colecoes[c];
    if (!mc) continue;
    const apagar = new Set(mc.apagar);
    const lista = (out[c] as Registro[]).filter((r) => !apagar.has(r.id));
    for (const r of mc.gravar) {
      const i = lista.findIndex((x) => x.id === r.id);
      if (i >= 0) lista[i] = r;
      else lista.push(r);
    }
    (out as unknown as Record<Colecao, Registro[]>)[c] = lista;
  }
  if (m.config) {
    out.config = de.config;
    out.exemplo = de.exemplo;
  }
  return out;
}

import { useSyncExternalStore } from 'react';
import type { DB } from './types';
import { CONFIG_PADRAO, CATALOGO_PADRAO } from './catalog';
import { dadosExemplo } from './seed';

const CHAVE = 'yb-gestao:v1';

function vazio(): DB {
  return {
    versao: 1,
    exemplo: false,
    clientes: [],
    consultorias: [],
    encontros: [],
    pagamentos: [],
    orcamentos: [],
    config: structuredClone(CONFIG_PADRAO),
  };
}

/** Garante campos novos em dados salvos por versões anteriores. */
function migrar(d: Partial<DB>): DB {
  const base = vazio();
  const out: DB = { ...base, ...d, config: { ...base.config, ...(d.config ?? {}) } } as DB;
  out.config.catalogo = { ...CATALOGO_PADRAO, ...(out.config.catalogo ?? {}) };
  out.consultorias = out.consultorias.map((c) => ({ ...c, linkKpi: c.linkKpi ?? '' }));
  return out;
}

function carregar(): DB {
  try {
    const raw = localStorage.getItem(CHAVE);
    if (raw) return migrar(JSON.parse(raw));
  } catch {
    /* dados corrompidos: começa de novo com exemplo */
  }
  return dadosExemplo();
}

let db: DB = carregar();
const ouvintes = new Set<() => void>();

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(db));
  } catch {
    /* sem espaço ou modo privado */
  }
}

// grava já na primeira visita (e o formato migrado), para os ids não mudarem a cada recarga
salvar();

function avisar() {
  ouvintes.forEach((f) => f());
}

export function useDB(): DB {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => db,
  );
}

export function getDB() {
  return db;
}

/** Altera os dados num rascunho e salva. */
export function update(fn: (d: DB) => void) {
  const rascunho = structuredClone(db);
  fn(rascunho);
  db = rascunho;
  salvar();
  avisar();
}

export function substituir(novo: DB) {
  db = migrar(novo);
  salvar();
  avisar();
}

export function limparTudo() {
  const config = db.config;
  db = { ...vazio(), config };
  salvar();
  avisar();
}

export function restaurarExemplo() {
  db = dadosExemplo();
  salvar();
  avisar();
}

// Sincroniza entre abas abertas
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE && e.newValue) {
      db = migrar(JSON.parse(e.newValue));
      avisar();
    }
  });
}

import { useSyncExternalStore } from 'react';
import type { DB } from './types';
import { CONFIG_PADRAO, CATALOGO_PADRAO, categoriaNova } from './catalog';
import type { OrcFrente } from './types';
import { dadosExemplo } from './seed';
import { fimDoContrato, fimEmVigor, mesesEntre } from './schedule';
import { supabase } from './supabase';

/* ────────────────────────────────────────────────────────────────
   Dados do app.

   Modo local (sem Supabase configurado): tudo no localStorage.
   Modo nuvem: o banco é a fonte da verdade. O app mantém uma cópia neste
   aparelho (abre rápido e aguenta ficar sem internet) e envia só o que mudou,
   comparando com a última versão que o servidor confirmou ("instantâneo").
   ──────────────────────────────────────────────────────────────── */

export const COLECOES = ['clientes', 'consultorias', 'encontros', 'pagamentos', 'orcamentos'] as const;
type Colecao = (typeof COLECOES)[number];
type Registro = { id: string };

const CHAVE_LOCAL = 'yb-gestao:v1';

export function vazio(): DB {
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
  // Catálogo antigo (as 5 frentes do site, num objeto) → a lista nova de categorias
  if (!Array.isArray(out.config.catalogo)) out.config.catalogo = structuredClone(CATALOGO_PADRAO);
  // Horas por item (novas): as do catálogo padrão quando o texto do item é o mesmo
  const horasPadrao: Record<string, number> = Object.assign({}, ...CATALOGO_PADRAO.map((c) => c.horas));
  out.config.catalogo = out.config.catalogo.map((c) =>
    c.horas ? c : { ...c, horas: Object.fromEntries(c.itens.filter((t) => t in horasPadrao).map((t) => [t, horasPadrao[t]])) },
  );
  // Itens gravados com as frentes antigas ('gestao', 'operacional') passam para as categorias novas
  // Contratos sem duração (antes o término podia ficar vazio = sem prazo): a duração vem do orçamento
  // de origem ou do término; o término passa a ser o último encontro previsto.
  out.consultorias = out.consultorias.map((c) => {
    if (c.meses) return c;
    const orc = out.orcamentos.find((o) => o.id === c.orcamentoId);
    const meses = orc?.duracaoMeses || (c.fim && c.inicio ? mesesEntre(c.inicio, c.fim) : 6);
    const x = { ...c, meses, diaSemana2: c.diaSemana2 ?? (c.diaSemana + 2) % 7 };
    return c.fim ? x : { ...x, fim: fimDoContrato(x) };
  });
  out.consultorias = out.consultorias.map((c) => ({
    ...c,
    linkKpi: c.linkKpi ?? '',
    diaSemana2: c.diaSemana2 ?? (c.diaSemana + 2) % 7,
    duracaoH2: c.duracaoH2 ?? c.duracaoH,
    escopo: c.escopo.map((i) => ({ ...i, frente: categoriaNova(i.frente, i.texto) })),
  }));
  // O término acompanha a regra do contrato (4 semanas por mês): recalculado a cada carga
  out.consultorias = out.consultorias.map((c) => ({ ...c, fim: fimEmVigor(c) }));
  out.orcamentos = out.orcamentos.map((o) => ({
    ...o,
    porte: o.porte ?? -1,
    encontrosHoras2: o.encontrosHoras2 ?? o.encontrosHoras,
    mostrarNotaFormato: o.mostrarNotaFormato ?? true,
  }));
  out.orcamentos = out.orcamentos.map((o) => {
    if (!o.frentes.some((f) => f.frente === 'gestao' || f.frente === 'operacional')) return o;
    const grupos: OrcFrente[] = [];
    for (const f of o.frentes) {
      const itens = f.itens.length ? f.itens : [''];
      for (const t of itens) {
        const id = categoriaNova(f.frente, t);
        let g = grupos.find((x) => x.frente === id);
        if (!g) grupos.push((g = { frente: id, itens: [] }));
        if (t) g.itens.push(t);
      }
    }
    return { ...o, frentes: grupos };
  });
  return out;
}

function ler(chave: string): DB | null {
  try {
    const raw = localStorage.getItem(chave);
    return raw ? migrar(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: DB | null) {
  try {
    if (valor) localStorage.setItem(chave, JSON.stringify(valor));
    else localStorage.removeItem(chave);
  } catch {
    /* sem espaço ou modo privado */
  }
}

/* ── Estado em memória ─────────────────────────────────────────── */

export type Sinc = 'local' | 'carregando' | 'vazio' | 'salvo' | 'salvando' | 'pendente' | 'erro';
export type Sessao = 'verificando' | 'fora' | 'dentro' | 'recuperacao';
interface Meta {
  sinc: Sinc;
  sessao: Sessao;
  email: string;
  erro: string;
}

let db: DB = supabase ? vazio() : ler(CHAVE_LOCAL) ?? migrar(dadosExemplo());
let meta: Meta = { sinc: supabase ? 'carregando' : 'local', sessao: supabase ? 'verificando' : 'dentro', email: '', erro: '' };
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
};
function setMeta(m: Partial<Meta>) {
  meta = { ...meta, ...m };
  avisar();
}

export const useDB = (): DB => useSyncExternalStore(assinar, () => db);
export const useMeta = (): Meta => useSyncExternalStore(assinar, () => meta);
export const getDB = () => db;

// Modo nuvem
let userId: string | null = null;
let instantaneo: DB | null = null; // última versão confirmada pelo servidor
const chaveUsuario = () => `yb-gestao:${userId}`;
const chaveInstantaneo = () => `yb-gestao:${userId}:servidor`;

function salvarLocal() {
  if (!supabase) return gravar(CHAVE_LOCAL, db);
  if (!userId) return;
  gravar(chaveUsuario(), db);
  gravar(chaveInstantaneo(), instantaneo);
}

if (!supabase) salvarLocal(); // grava o exemplo já na primeira visita

/* ── Diferenças entre duas versões ─────────────────────────────── */

interface Mudancas {
  colecoes: Partial<Record<Colecao, { gravar: Registro[]; apagar: string[] }>>;
  config: boolean;
}

function diferencas(antes: DB, depois: DB): Mudancas {
  const m: Mudancas = { colecoes: {}, config: false };
  for (const c of COLECOES) {
    const a = new Map((antes[c] as Registro[]).map((r) => [r.id, JSON.stringify(r)]));
    const ids = new Set<string>();
    const gravarLista: Registro[] = [];
    for (const r of depois[c] as Registro[]) {
      ids.add(r.id);
      if (a.get(r.id) !== JSON.stringify(r)) gravarLista.push(r);
    }
    const apagar = [...a.keys()].filter((id) => !ids.has(id));
    if (gravarLista.length || apagar.length) m.colecoes[c] = { gravar: gravarLista, apagar };
  }
  m.config = JSON.stringify(antes.config) !== JSON.stringify(depois.config) || antes.exemplo !== depois.exemplo;
  return m;
}

const semMudancas = (m: Mudancas) => !m.config && Object.keys(m.colecoes).length === 0;

/** Aplica as mudanças locais sobre a versão do servidor (o que foi editado aqui vence). */
function aplicar(m: Mudancas, sobre: DB, de: DB): DB {
  const out = structuredClone(sobre);
  for (const c of COLECOES) {
    const mc = m.colecoes[c];
    if (!mc) continue;
    let lista = (out[c] as Registro[]).filter((r) => !mc.apagar.includes(r.id));
    for (const r of mc.gravar) {
      const i = lista.findIndex((x) => x.id === r.id);
      if (i >= 0) lista[i] = r;
      else lista = [...lista, r];
    }
    (out as unknown as Record<Colecao, Registro[]>)[c] = lista;
  }
  if (m.config) {
    out.config = de.config;
    out.exemplo = de.exemplo;
  }
  return out;
}

/* ── Conversa com o servidor ───────────────────────────────────── */

async function baixar(): Promise<DB | null> {
  const sb = supabase!;
  const [cfg, ...cols] = await Promise.all([
    sb.from('configuracao').select('data').maybeSingle(),
    ...COLECOES.map((c) => sb.from(c).select('id, data').order('criado_em')),
  ]);
  for (const r of [cfg, ...cols]) if (r.error) throw r.error;
  const vazioServidor = !cfg.data && cols.every((r) => !r.data?.length);
  if (vazioServidor) return null;
  const d = vazio();
  const extra = (cfg.data?.data ?? {}) as { config?: DB['config']; exemplo?: boolean };
  if (extra.config) d.config = extra.config;
  d.exemplo = !!extra.exemplo;
  COLECOES.forEach((c, i) => {
    (d as unknown as Record<Colecao, unknown[]>)[c] = (cols[i].data ?? []).map((r: { data: unknown }) => r.data);
  });
  return migrar(d);
}

let enviando = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function agendarEnvio(ms = 700) {
  if (!supabase || !userId || meta.sinc === 'vazio') return;
  clearTimeout(timer);
  timer = setTimeout(enviar, ms);
}

async function enviar() {
  if (!supabase || !userId) return;
  if (enviando) return agendarEnvio(400);
  const base = instantaneo ?? vazio();
  const alvo = db;
  const m = diferencas(base, alvo);
  if (semMudancas(m)) {
    instantaneo = alvo;
    salvarLocal();
    if (meta.sinc !== 'salvo') setMeta({ sinc: 'salvo', erro: '' });
    return;
  }
  enviando = true;
  setMeta({ sinc: 'salvando' });
  try {
    for (const c of COLECOES) {
      const mc = m.colecoes[c];
      if (!mc) continue;
      if (mc.gravar.length) {
        const { error } = await supabase.from(c).upsert(
          mc.gravar.map((r) => ({ user_id: userId, id: r.id, data: r })),
          { onConflict: 'user_id,id' },
        );
        if (error) throw error;
      }
      if (mc.apagar.length) {
        const { error } = await supabase.from(c).delete().eq('user_id', userId).in('id', mc.apagar);
        if (error) throw error;
      }
    }
    if (m.config) {
      const { error } = await supabase
        .from('configuracao')
        .upsert({ user_id: userId, data: { config: alvo.config, exemplo: alvo.exemplo } }, { onConflict: 'user_id' });
      if (error) throw error;
    }
    instantaneo = alvo;
    salvarLocal();
    setMeta({ sinc: db === alvo ? 'salvo' : 'salvando', erro: '' });
  } catch (e) {
    setMeta({ sinc: navigator.onLine === false ? 'pendente' : 'erro', erro: (e as Error).message ?? String(e) });
    timer = setTimeout(enviar, 15000);
  } finally {
    enviando = false;
  }
  if (db !== alvo) agendarEnvio(300);
}

let ultimaBusca = 0;

/** Traz o que mudou em outro aparelho, se aqui não há nada pendente. */
async function atualizarDoServidor() {
  if (!supabase || !userId || enviando || meta.sinc === 'vazio') return;
  if (Date.now() - ultimaBusca < 20000) return;
  if (!semMudancas(diferencas(instantaneo ?? vazio(), db))) return agendarEnvio(0);
  ultimaBusca = Date.now();
  try {
    const remoto = await baixar();
    if (!remoto || enviando || !semMudancas(diferencas(instantaneo ?? vazio(), db))) return;
    if (!semMudancas(diferencas(db, remoto))) {
      db = remoto;
      instantaneo = remoto;
      salvarLocal();
      avisar();
    }
  } catch {
    /* sem internet: tenta na próxima */
  }
}

async function entrar(id: string, email: string) {
  if (userId === id) return;
  userId = id;
  const local = ler(chaveUsuario());
  instantaneo = ler(chaveInstantaneo());
  db = local ?? vazio();
  setMeta({ sessao: meta.sessao === 'recuperacao' ? 'recuperacao' : 'dentro', email, sinc: 'carregando', erro: '' });
  try {
    const remoto = await baixar();
    ultimaBusca = Date.now();
    if (!remoto) {
      if (local && instantaneo) {
        // o servidor foi esvaziado, mas este aparelho tem os dados: reenvia tudo
        instantaneo = vazio();
        setMeta({ sinc: 'salvando' });
        return enviar();
      }
      db = vazio();
      return setMeta({ sinc: 'vazio' });
    }
    const pendente = local && instantaneo ? diferencas(instantaneo, local) : null;
    db = pendente && !semMudancas(pendente) ? aplicar(pendente, remoto, local!) : remoto;
    instantaneo = remoto;
    salvarLocal();
    setMeta({ sinc: 'salvo' });
    agendarEnvio(0);
  } catch (e) {
    setMeta({ sinc: local ? 'pendente' : 'erro', erro: (e as Error).message ?? String(e) });
    if (local) timer = setTimeout(enviar, 15000);
  }
}

function sairLocal() {
  clearTimeout(timer);
  userId = null;
  instantaneo = null;
  db = vazio();
  setMeta({ sessao: 'fora', email: '', sinc: 'carregando', erro: '' });
}

/** Primeiro acesso: o banco está vazio e a pessoa escolhe como começar. */
export function comecar(como: 'zero' | 'exemplo' | 'navegador') {
  const doNavegador = ler(CHAVE_LOCAL);
  db = como === 'exemplo' ? migrar(dadosExemplo()) : como === 'navegador' && doNavegador ? doNavegador : vazio();
  instantaneo = vazio();
  salvarLocal();
  setMeta({ sinc: 'salvando' });
  enviar();
}

/** Há dados de uma versão sem login neste navegador? */
export function temDadosNoNavegador() {
  const d = ler(CHAVE_LOCAL);
  return !!d && !d.exemplo && (d.clientes.length > 0 || d.orcamentos.length > 0);
}

export async function sair() {
  if (!supabase) return;
  if (!semMudancas(diferencas(instantaneo ?? vazio(), db))) {
    await enviar();
    if (!semMudancas(diferencas(instantaneo ?? vazio(), db)) && !window.confirm('Há alterações que ainda não chegaram ao servidor e serão perdidas. Sair mesmo assim?')) return;
  }
  if (userId) {
    gravar(chaveUsuario(), null);
    gravar(chaveInstantaneo(), null);
  }
  await supabase.auth.signOut();
  sairLocal();
}

export function tentarDeNovo() {
  if (userId && meta.sinc === 'erro' && !instantaneo && !ler(chaveUsuario())) {
    const id = userId;
    userId = null;
    entrar(id, meta.email);
  } else enviar();
}

export function sessaoRecuperada() {
  setMeta({ sessao: 'dentro' });
}

if (supabase) {
  supabase.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'PASSWORD_RECOVERY') setMeta({ sessao: 'recuperacao' });
    // fora do callback, como pede o supabase-js
    setTimeout(() => {
      if (sessao?.user) entrar(sessao.user.id, sessao.user.email ?? ''); else if (evento === 'SIGNED_OUT' || evento === 'INITIAL_SESSION') sairLocal();
    }, 0);
  });
  window.addEventListener('focus', atualizarDoServidor);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && atualizarDoServidor());
  window.addEventListener('online', () => agendarEnvio(0));
}

/* ── Alterações ────────────────────────────────────────────────── */

/** Altera os dados num rascunho, salva neste aparelho e envia ao servidor. */
export function update(fn: (d: DB) => void) {
  const rascunho = structuredClone(db);
  fn(rascunho);
  db = rascunho;
  salvarLocal();
  avisar();
  agendarEnvio();
}

export function substituir(novo: DB) {
  db = migrar(novo);
  salvarLocal();
  avisar();
  agendarEnvio(0);
}

export function limparTudo() {
  db = { ...vazio(), config: db.config };
  salvarLocal();
  avisar();
  agendarEnvio(0);
}

export function restaurarExemplo() {
  db = migrar(dadosExemplo());
  salvarLocal();
  avisar();
  agendarEnvio(0);
}

// Sincroniza entre abas abertas (modo local)
if (typeof window !== 'undefined' && !supabase) {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE_LOCAL && e.newValue) {
      db = migrar(JSON.parse(e.newValue));
      avisar();
    }
  });
}

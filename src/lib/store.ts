import { useSyncExternalStore } from 'react';
import { produce, setAutoFreeze } from 'immer';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { DB } from './types';
import { CONFIG_PADRAO, CATALOGO_PADRAO, categoriaNova } from './catalog';
import type { OrcFrente } from './types';
import { dadosExemplo } from './seed';
import { fimDoContrato, fimEmVigor, mesesEntre } from './schedule';
import { supabase } from './supabase';
import { aplicar, COLECOES, COLECOES_GESTAO, diferencas, iguais, semMudancas, type Colecao } from './sinc';

/* ────────────────────────────────────────────────────────────────
   Dados do app.

   Modo local (sem Supabase configurado): tudo no localStorage.
   Modo nuvem: o banco é a fonte da verdade. O app mantém uma cópia neste
   aparelho (abre rápido e aguenta ficar sem internet) e envia só o que mudou,
   comparando com a última versão que o servidor confirmou ("instantâneo").

   As alterações passam pelo Immer: só os registros mexidos viram objetos novos,
   o resto continua o mesmo objeto. Assim a comparação pula o que não mudou
   sem precisar transformar tudo em texto a cada tecla.
   ──────────────────────────────────────────────────────────────── */

// Sem congelar: dados vindos do servidor e do aparelho continuam objetos comuns.
setAutoFreeze(false);

export { COLECOES };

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
    cadernos: [],
    folhas: [],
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

// Gravar no aparelho a cada tecla custa caro com muitos dados: junta as alterações em ~300 ms.
let timerLocal: ReturnType<typeof setTimeout> | undefined;
function salvarLocalLogo() {
  clearTimeout(timerLocal);
  timerLocal = setTimeout(salvarLocal, 300);
}
if (typeof window !== 'undefined') {
  // ao fechar ou esconder a aba, grava o que estiver esperando
  const agora = () => {
    if (timerLocal) {
      clearTimeout(timerLocal);
      timerLocal = undefined;
      salvarLocal();
    }
  };
  window.addEventListener('pagehide', agora);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && agora());
}

/* ── Conversa com o servidor ───────────────────────────────────── */

async function baixar(): Promise<DB | null> {
  const sb = supabase!;
  const [cfg, ...cols] = await Promise.all([
    sb.from('configuracao').select('data').maybeSingle(),
    ...COLECOES.map((c) => sb.from(c).select('id, data').order('criado_em')),
  ]);
  // As tabelas do caderno vieram depois: se a migração ainda não foi aplicada, a gestão segue funcionando.
  const opcional = (c: Colecao) => c === 'cadernos' || c === 'folhas';
  if (cfg.error) throw cfg.error;
  cols.forEach((r, i) => {
    if (r.error && opcional(COLECOES[i]) && /does not exist|schema cache|PGRST205|42P01/i.test(`${r.error.code} ${r.error.message}`)) {
      semCaderno = true;
      Object.assign(r, { error: null, data: [] });
    }
  });
  for (const r of cols) if (r.error) throw r.error;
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

/** O banco ainda não tem as tabelas do caderno (migração 20261217000000_caderno.sql não aplicada). */
let semCaderno = false;
export const cadernoIndisponivel = () => semCaderno;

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
      if (semCaderno && (c === 'cadernos' || c === 'folhas')) continue;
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
    if (atualizarDepois && db === alvo) {
      atualizarDepois = false;
      setTimeout(() => atualizarDoServidor(true), 0);
    }
  } catch (e) {
    setMeta({ sinc: navigator.onLine === false ? 'pendente' : 'erro', erro: (e as Error).message ?? String(e) });
    timer = setTimeout(enviar, 15000);
  } finally {
    enviando = false;
  }
  if (db !== alvo) agendarEnvio(300);
}

let ultimaBusca = 0;
let atualizarDepois = false;

/** Traz o que mudou em outro aparelho. O que foi alterado aqui e ainda não subiu
 *  é reaplicado por cima (vence o deste aparelho, registro a registro). */
async function atualizarDoServidor(forcar = false) {
  if (!supabase || !userId || meta.sinc === 'vazio' || meta.sinc === 'carregando') return;
  if (enviando) {
    atualizarDepois = true;
    return;
  }
  if (!forcar && Date.now() - ultimaBusca < 20000) return;
  ultimaBusca = Date.now();
  try {
    const remoto = await baixar();
    if (!remoto) return;
    if (enviando) {
      atualizarDepois = true;
      return;
    }
    const base = instantaneo ?? vazio();
    if (semMudancas(diferencas(base, remoto))) return; // nada novo no servidor
    const pendente = diferencas(base, db);
    db = semMudancas(pendente) ? remoto : aplicar(pendente, remoto, db);
    instantaneo = remoto;
    salvarLocal();
    avisar();
    if (!semMudancas(pendente)) agendarEnvio(0);
  } catch {
    /* sem internet: tenta na próxima */
  }
}

/* Tempo real: o Supabase avisa quando outro aparelho grava. Os avisos das nossas
   próprias gravações são ignorados (o conteúdo é igual ao último confirmado). */
let canal: RealtimeChannel | null = null;
let timerRemoto: ReturnType<typeof setTimeout> | undefined;

function ouvirMudancas() {
  if (!supabase || !userId) return;
  pararDeOuvir();
  const dono = userId;
  const ch = supabase.channel(`yb-gestao-${dono}`);
  for (const tabela of [...COLECOES, 'configuracao'] as const) {
    ch.on('postgres_changes', { event: '*', schema: 'public', table: tabela, filter: `user_id=eq.${dono}` }, (p) => {
      const novo = p.new as { id?: string; user_id?: string; data?: unknown };
      const velho = p.old as { id?: string; user_id?: string };
      if ((novo?.user_id ?? velho?.user_id) && (novo?.user_id ?? velho?.user_id) !== dono) return;
      const base = instantaneo;
      if (base) {
        if (tabela === 'configuracao') {
          const d = novo?.data as { config?: unknown; exemplo?: boolean } | undefined;
          if (d && iguais(d.config, base.config) && !!d.exemplo === base.exemplo) return;
        } else if (p.eventType === 'DELETE') {
          if (!(base[tabela] as { id: string }[]).some((r) => r.id === velho?.id)) return;
        } else {
          const r = (base[tabela] as { id: string }[]).find((x) => x.id === novo?.id);
          if (r && iguais(r, novo?.data)) return;
        }
      }
      clearTimeout(timerRemoto);
      timerRemoto = setTimeout(() => atualizarDoServidor(true), 800);
    });
  }
  canal = ch.subscribe();
}

function pararDeOuvir() {
  clearTimeout(timerRemoto);
  if (canal && supabase) supabase.removeChannel(canal);
  canal = null;
}

async function entrar(id: string, email: string) {
  if (userId === id) return;
  userId = id;
  const local = ler(chaveUsuario());
  instantaneo = ler(chaveInstantaneo());
  db = local ?? vazio();
  setMeta({ sessao: meta.sessao === 'recuperacao' ? 'recuperacao' : 'dentro', email, sinc: 'carregando', erro: '' });
  ouvirMudancas();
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
  pararDeOuvir();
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

export async function sair(perguntar: (msg: string) => Promise<boolean> = async (msg) => window.confirm(msg)) {
  if (!supabase) return;
  if (!semMudancas(diferencas(instantaneo ?? vazio(), db))) {
    await enviar();
    if (!semMudancas(diferencas(instantaneo ?? vazio(), db)) && !(await perguntar('Há alterações que ainda não chegaram ao servidor e serão perdidas. Sair mesmo assim?'))) return;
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
  window.addEventListener('focus', () => atualizarDoServidor());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && atualizarDoServidor());
  // reserva, caso o tempo real caia: confere a cada 2 minutos com a aba visível
  setInterval(() => document.visibilityState === 'visible' && atualizarDoServidor(), 120000);
  window.addEventListener('online', () => agendarEnvio(0));
}

/* ── Alterações ────────────────────────────────────────────────── */

/** Altera os dados num rascunho, salva neste aparelho e envia ao servidor. */
export function update(fn: (d: DB) => void) {
  const novo = produce(db, (d) => {
    fn(d as DB);
  });
  if (novo === db) return;
  db = novo;
  salvarLocalLogo();
  avisar();
  agendarEnvio();
}

/** Como `update`, e devolve a função que desfaz só o que esta alteração mexeu
 *  (o que mudou depois, em outros registros, fica como está). */
export function updateComDesfazer(fn: (d: DB) => void): () => void {
  const antes = db;
  update(fn);
  const depois = db;
  if (antes === depois) return () => {};
  const volta = diferencas(depois, antes);
  return () => {
    db = aplicar(volta, db, antes);
    salvarLocal();
    avisar();
    agendarEnvio(0);
  };
}

/** Troca todos os dados (backup importado). Devolve a função que desfaz.
 *  Backup de antes do caderno (sem cadernos e folhas): o caderno atual fica como está. */
export function substituir(novo: DB) {
  const dados = migrar(novo);
  if (!('cadernos' in novo)) {
    dados.cadernos = db.cadernos;
    dados.folhas = db.folhas;
  }
  return updateComDesfazer((d) => void Object.assign(d, dados));
}

/** Apaga clientes, consultorias, encontros, pagamentos e orçamentos (as configurações e o caderno ficam). Devolve a função que desfaz. */
export function limparTudo() {
  return updateComDesfazer((d) => {
    for (const c of COLECOES_GESTAO) (d as unknown as Record<Colecao, unknown[]>)[c] = [];
    d.exemplo = false;
  });
}

export function restaurarExemplo() {
  const ex = migrar(dadosExemplo());
  return updateComDesfazer((d) => void Object.assign(d, { ...ex, cadernos: d.cadernos, folhas: d.folhas }));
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

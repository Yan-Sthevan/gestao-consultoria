import type { Cliente, Config, FaixaPorte, Frequencia, OrcFrente, Orcamento } from './types';
import { categoria } from './catalog';

/* Horas estimadas do escopo: só para você, nunca saem no orçamento impresso. */

/** Encontros por mês em cada frequência. A base é sempre 4 semanas por mês: as semanas que sobram no ano
 *  ficam para férias e feriados (um pacote de 6 meses semanal = 24 encontros, mesmo que termine antes). */
export const SEMANAS_POR_MES = 4;
export const ENCONTROS_POR_MES: Record<Frequencia, number> = {
  duas: 2 * SEMANAS_POR_MES,
  semanal: SEMANAS_POR_MES,
  quinzenal: SEMANAS_POR_MES / 2,
  mensal: 1,
};

/** Horas de um item para este cliente: as do catálogo × o fator do porte; um item digitado só para o cliente
 *  vale as horas anotadas no orçamento, sem fator (você já pensa nelas para aquele cliente). */
export function horasItem(cfg: Config, f: OrcFrente, texto: string, fator = 1) {
  const cat = categoria(cfg, f.frente);
  if (cat.itens.includes(texto)) return (cat.horas[texto] ?? cfg.horasItemPadrao) * fator;
  return f.horas?.[texto] ?? cfg.horasItemPadrao;
}

export const horasFrente = (cfg: Config, f: OrcFrente, fator = 1) => f.itens.reduce((s, t) => s + horasItem(cfg, f, t, fator), 0);

export const horasEscopo = (cfg: Config, frentes: OrcFrente[], fator = 1) => frentes.reduce((s, f) => s + horasFrente(cfg, f, fator), 0);

/** Primeiro número do campo "Funcionários" do cliente ("45", "40 a 50" → 40). */
export const numFuncionarios = (c?: Cliente): number | null => {
  const m = c?.funcionarios.match(/\d+/);
  return m ? Number(m[0]) : null;
};

export const faixaPorFuncionarios = (faixas: FaixaPorte[], n: number) => {
  const i = faixas.findIndex((f) => f.ate === null || n <= f.ate);
  return i >= 0 ? i : faixas.length - 1;
};

export function nomeFaixa(faixas: FaixaPorte[], i: number) {
  const f = faixas[i];
  const de = i > 0 ? (faixas[i - 1].ate ?? 0) + 1 : 0;
  if (f.ate === null) return de > 0 ? `Acima de ${de - 1} funcionários` : 'Qualquer porte';
  return de > 0 ? `${de} a ${f.ate} funcionários` : `Até ${f.ate} funcionários`;
}

/** Faixa usada no orçamento: a escolhida à mão ou a do número de funcionários do cliente. */
export function porteDoOrcamento(cfg: Config, o: Orcamento, cli?: Cliente) {
  const faixas = cfg.faixasPorte;
  const n = numFuncionarios(cli);
  const manual = o.porte >= 0 && o.porte < faixas.length;
  const indice = manual ? o.porte : n !== null ? faixaPorFuncionarios(faixas, n) : 0;
  return { indice, manual, funcionarios: n, fator: faixas[indice]?.fator ?? 1 };
}

/** Como os encontros acontecem: frequência e horas de cada encontro (horas2 = 2º encontro da semana, só em 'duas'). */
export interface Formato {
  frequencia: Frequencia;
  horas: number;
  horas2: number;
}

export interface Sugestao extends Formato {
  meses: number;
  total: number;
}

/** Encontros de um contrato: encontros por mês × meses. É o que vale no contrato; os meses são uma estimativa. */
export const encontrosNoContrato = (frequencia: Frequencia, meses: number) => Math.max(1, Math.round(ENCONTROS_POR_MES[frequencia] * (meses || 1)));

/** Horas por mês de um formato (4 semanas por mês). */
export const horasPorMes = (f: Formato) =>
  f.frequencia === 'duas' ? SEMANAS_POR_MES * (f.horas + f.horas2) : ENCONTROS_POR_MES[f.frequencia] * f.horas;

export const capacidade = (f: Formato, meses: number) => horasPorMes(f) * meses;

export const mesmoFormato = (a: Formato, b: Formato) =>
  a.frequencia === b.frequencia &&
  (a.frequencia === 'duas'
    ? Math.max(a.horas, a.horas2) === Math.max(b.horas, b.horas2) && Math.min(a.horas, a.horas2) === Math.min(b.horas, b.horas2)
    : a.horas === b.horas);

/** Durações em que as sugestões podem ser vistas. */
export const PRAZOS = [2, 3, 4, 5, 6, 8, 9, 10, 12];

/** Os turnos de trabalho: o meio período tem 3h e o dia inteiro, 6h. */
export const MEIO_PERIODO = 3;
export const DIA_INTEIRO = 6;

/** Tamanhos de encontro considerados: os dois turnos e, como alternativa, encontros de 4h e 2h. */
const TAMANHOS = [DIA_INTEIRO, 4, MEIO_PERIODO, 2];

/** Todos os formatos possíveis: 1 encontro (semanal, quinzenal, mensal) ou 2 por semana, inclusive
 *  com dias de tamanhos diferentes (6h + 3h). Entram também as horas que o orçamento já usa. */
export function formatosPossiveis(atual?: Formato): Formato[] {
  const hs = [...new Set([...TAMANHOS, atual?.horas ?? 0, atual?.horas2 ?? 0])].filter((h) => h > 0 && h <= 12).sort((x, y) => y - x);
  const out: Formato[] = [];
  for (const h of hs) for (const frequencia of ['semanal', 'quinzenal', 'mensal'] as const) out.push({ frequencia, horas: h, horas2: h });
  for (const h of hs) for (const h2 of hs) if (h2 <= h) out.push({ frequencia: 'duas', horas: h, horas2: h2 });
  return out;
}

/** Quanto um formato "foge" do comum: dia inteiro e meio período não pesam; outros tamanhos pesam. */
const estranheza = (h: number) => (h === DIA_INTEIRO || h === MEIO_PERIODO ? 0 : 0.25);

/** Formatos que cobrem as horas no prazo dado, do que sobra menos para o que sobra mais.
 *  Mostra até `n`; formatos que sobram mais de metade só entram se faltar opção. */
export function sugestoesNoPrazo(total: number, meses: number, atual?: Formato, n = 5): Sugestao[] {
  if (total <= 0 || meses <= 0) return [];
  const lista = formatosPossiveis(atual)
    .map((f) => {
      const cap = capacidade(f, meses);
      const sobra = (cap - total) / total;
      const nota = sobra + estranheza(f.horas) + (f.frequencia === 'duas' ? estranheza(f.horas2) : 0) - (atual && mesmoFormato(f, atual) ? 0.03 : 0);
      return { ...f, horas2: f.frequencia === 'duas' ? f.horas2 : f.horas, meses, total: cap, sobra, nota };
    })
    .filter((x) => x.total >= total - 0.5)
    .sort((a, b) => a.nota - b.nota);
  const boas = lista.filter((x) => x.sobra <= 0.5);
  return (boas.length >= 2 ? boas : lista.slice(0, 2)).slice(0, n).map(({ frequencia, horas, horas2, meses, total }) => ({ frequencia, horas, horas2, meses, total }));
}

/** Prazo inicial das sugestões: a duração do orçamento, se couber; senão o primeiro prazo que dá. */
export function prazoInicial(total: number, meses: number) {
  if (sugestoesNoPrazo(total, meses).length) return meses;
  return PRAZOS.find((m) => sugestoesNoPrazo(total, m).length) ?? meses;
}

const turno = (h: number, plural = false) =>
  h === DIA_INTEIRO ? (plural ? 'dias inteiros' : 'dia inteiro') : h === MEIO_PERIODO ? (plural ? 'meios períodos' : 'meio período') : `${plural ? 'encontros' : 'encontro'} de ${h}h`;

/** "1 dia inteiro + 1 meio período por semana", "2 meios períodos por semana", "1 dia inteiro a cada 15 dias"… */
export function descreverFormato(f: Formato) {
  if (f.frequencia === 'duas') {
    if (f.horas === f.horas2) return `2 ${turno(f.horas, true)} por semana`;
    const [a, b] = f.horas >= f.horas2 ? [f.horas, f.horas2] : [f.horas2, f.horas];
    return `1 ${turno(a)} + 1 ${turno(b)} por semana`;
  }
  const quando = f.frequencia === 'semanal' ? 'por semana' : f.frequencia === 'quinzenal' ? 'a cada 15 dias' : 'por mês';
  return `1 ${turno(f.horas)} ${quando}`;
}

/** "6h + 3h por semana", "3h por encontro" */
export const horasDoFormato = (f: Formato) =>
  f.frequencia === 'duas' ? (f.horas === f.horas2 ? `${f.horas}h + ${f.horas2}h por semana` : `${Math.max(f.horas, f.horas2)}h + ${Math.min(f.horas, f.horas2)}h por semana`) : `${f.horas}h por encontro`;

/* Valores: sugestão de preço pelas horas de encontro contratadas (não pelas horas do escopo). */

export const temPreco = (cfg: Config) => cfg.valorHora > 0 || cfg.valorMeioPeriodo > 0 || cfg.valorDiaria > 0;

/** Valor da hora; sem ele, sai do meio período ou da diária. */
const valorDaHora = (cfg: Config) => cfg.valorHora || cfg.valorMeioPeriodo / MEIO_PERIODO || cfg.valorDiaria / DIA_INTEIRO || 0;

/** Preço de um encontro: meio período e diária usam o preço próprio, se houver; o resto vale horas × hora. */
export function precoEncontro(cfg: Config, h: number) {
  if (h === MEIO_PERIODO && cfg.valorMeioPeriodo > 0) return cfg.valorMeioPeriodo;
  if (h === DIA_INTEIRO && cfg.valorDiaria > 0) return cfg.valorDiaria;
  return h * valorDaHora(cfg);
}

/** Mensalidade sugerida para um formato: encontros do mês × preço de cada encontro. */
export function valorPorMes(cfg: Config, f: Formato) {
  const v =
    f.frequencia === 'duas'
      ? SEMANAS_POR_MES * (precoEncontro(cfg, f.horas) + precoEncontro(cfg, f.horas2))
      : ENCONTROS_POR_MES[f.frequencia] * precoEncontro(cfg, f.horas);
  return Math.round(v * 100) / 100;
}

export const fmtMeses = (m: number) => `${m} ${m === 1 ? 'mês' : 'meses'}`;

/** "2× por semana", "1× por semana", "a cada 15 dias", "1× por mês" */
export const RITMO: Record<Frequencia, string> = {
  duas: '2× por semana',
  semanal: '1× por semana',
  quinzenal: 'A cada 15 dias',
  mensal: '1× por mês',
};

export const fmtHoras = (h: number) => `${Math.round(h).toLocaleString('pt-BR')}h`;
/** Horas de um item: até uma casa decimal (8h × 1,3 = 10,4h). */
export const fmtHorasItem = (h: number) => `${(Math.round(h * 10) / 10).toLocaleString('pt-BR')}h`;
export const fmtFator = (f: number) => `×${f.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`;

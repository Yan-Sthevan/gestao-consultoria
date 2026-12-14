import type { Cliente, Config, FaixaPorte, Frequencia, OrcFrente, Orcamento } from './types';
import { categoria } from './catalog';

/* Horas estimadas do escopo: só para você, nunca saem no orçamento impresso. */

/** Encontros por mês em cada frequência (52 semanas ÷ 12 meses). */
export const ENCONTROS_POR_MES: Record<Frequencia, number> = {
  duas: 104 / 12,
  semanal: 52 / 12,
  quinzenal: 26 / 12,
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

export const capacidade = (freq: Frequencia, horas: number, meses: number) => ENCONTROS_POR_MES[freq] * horas * meses;

export interface Sugestao {
  frequencia: Frequencia;
  horas: number;
  meses: number;
  total: number;
}

/** Uma sugestão por frequência (da mais intensa à mais espaçada), cobrindo as horas com pouca sobra.
 *  Prefere manter as horas por encontro atuais e durações de até 12 meses. */
export function sugerirFormatos(total: number, horasAtual: number): Sugestao[] {
  if (total <= 0) return [];
  const opcoesHoras = [...new Set([horasAtual, 4, 3, 8, 2])].filter((h) => h > 0);
  const melhorDe = (frequencia: Frequencia, maxMeses: number) => {
    let melhor: (Sugestao & { nota: number }) | null = null;
    for (const horas of opcoesHoras) {
      const meses = Math.max(1, Math.ceil(total / (ENCONTROS_POR_MES[frequencia] * horas)));
      if (meses < 2 || meses > maxMeses) continue;
      const cap = capacidade(frequencia, horas, meses);
      // menos sobra é melhor; trocar as horas por encontro pesa
      const nota = (cap - total) / total + (horas === horasAtual ? 0 : 0.2) + (horas < 3 ? 0.1 : 0);
      if (!melhor || nota < melhor.nota) melhor = { frequencia, horas, meses, total: cap, nota };
    }
    return melhor;
  };
  const ordem: Frequencia[] = ['duas', 'semanal', 'quinzenal', 'mensal'];
  let lista = ordem.map((f) => melhorDe(f, 12)).filter((x) => x !== null);
  if (!lista.length) lista = ordem.map((f) => melhorDe(f, 36)).filter((x) => x !== null);
  return lista.slice(0, 3).map((s) => ({ frequencia: s.frequencia, horas: s.horas, meses: s.meses, total: s.total }));
}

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

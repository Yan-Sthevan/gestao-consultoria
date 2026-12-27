import { ACTION_STATUSES, isLate, sortFindings, type Action, type ActionStatus, type Finding } from './findings';

/** Quadrantes da matriz. Impacto é alto a partir de 3; esforço, a partir de 4. */
export const QUADRANTS = { primeiro: 'Fazer primeiro', planejar: 'Planejar', encaixar: 'Encaixar na rotina', adiar: 'Adiar' } as const;
export type Quadrant = keyof typeof QUADRANTS;

export const quadrantOf = ({ impacto, esforco }: Pick<Finding, 'impacto' | 'esforco'>): Quadrant =>
  impacto >= 3 ? (esforco >= 4 ? 'planejar' : 'primeiro') : esforco >= 4 ? 'adiar' : 'encaixar';

type Rated = Pick<Finding, 'id' | 'titulo' | 'impacto' | 'esforco' | 'situacao' | 'criado_em' | 'custo_mensal'>;
export type Numbered = Pick<Finding, 'id' | 'titulo' | 'impacto' | 'esforco'> & { number: number };

/** Problemas não resolvidos, numerados por prioridade. O número liga o ponto da matriz ao nome. */
export const matrixItems = (findings: Rated[]): Numbered[] =>
  sortFindings(findings.filter((f) => f.situacao !== 'resolvido')).map(({ id, titulo, impacto, esforco }, i) => ({ id, titulo, impacto, esforco, number: i + 1 }));

export interface Cost {
  id: string;
  titulo: string;
  value: number;
  /** Parte do total somada até este problema, de 0 a 1. */
  cumulative: number;
}

/** Problemas não resolvidos com custo, do maior para o menor. */
export function costItems(findings: Rated[]): { items: Cost[]; total: number } {
  const priced = findings.filter((f) => f.situacao !== 'resolvido' && (f.custo_mensal ?? 0) > 0).sort((a, b) => b.custo_mensal! - a.custo_mensal!);
  // Em centavos, para a soma de valores quebrados fechar no total.
  const cents = priced.map((f) => Math.round(f.custo_mensal! * 100));
  const total = cents.reduce((sum, c) => sum + c, 0);
  let sum = 0;
  const items = priced.map((f, i) => {
    sum += cents[i];
    return { id: f.id, titulo: f.titulo, value: cents[i] / 100, cumulative: sum / total };
  });
  return { items, total: total / 100 };
}

export interface Progress {
  status: ActionStatus;
  count: number;
  late: number;
}

/** Quantas ações em cada status, das concluídas para as que faltam começar. */
export const planProgress = (actions: Pick<Action, 'situacao' | 'prazo'>[], today: string): Progress[] =>
  (Object.keys(ACTION_STATUSES) as ActionStatus[]).reverse().map((status) => {
    const list = actions.filter((a) => a.situacao === status);
    return { status, count: list.length, late: list.filter((a) => isLate(a, today)).length };
  });

/** Divide uma lista longa em páginas do PDF: a primeira costuma caber menos, por dividir espaço com o gráfico. */
export function paginate<T>(items: T[], first: number, rest = first): T[][] {
  const pages = [items.slice(0, first)];
  for (let i = first; i < items.length; i += rest) pages.push(items.slice(i, i + rest));
  return pages;
}

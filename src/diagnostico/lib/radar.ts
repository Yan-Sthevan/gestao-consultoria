/** Regras do Radar de Maturidade. Sem tela nem banco, para poder ser testado. */

/** Códigos iguais aos do catálogo de escopo do Orçamento. */
export const AREAS = {
  estrategia: 'Estratégia',
  financeiro: 'Financeiro',
  pessoas: 'Pessoas',
  comercial: 'Comercial',
  marketing: 'Marketing',
  operacoes: 'Operações',
  compras: 'Compras e estoque',
  tecnologia: 'Tecnologia',
  governanca: 'Governança',
} as const;
export type Area = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as Area[];
export const isArea = (value: string): value is Area => Object.hasOwn(AREAS, value);

export const ANSWERS = { sim: 'Sim', parcial: 'Parcial', nao: 'Não', nao_se_aplica: 'Não se aplica' } as const;
export type Answer = keyof typeof ANSWERS;

const POINTS: Record<Answer, number | null> = { sim: 1, parcial: 0.5, nao: 0, nao_se_aplica: null };

export type Level = 'critico' | 'desenvolvimento' | 'estruturado';
export const LEVELS: Record<Level, string> = {
  critico: 'Crítico',
  desenvolvimento: 'Em desenvolvimento',
  estruturado: 'Estruturado',
};

/** Nota do checklist, de 0 a 10. `null` quando nenhuma pergunta conta. */
export function checklistGrade(answers: (Answer | null)[]): number | null {
  const points = answers.map((a) => (a ? POINTS[a] : null)).filter((p) => p !== null);
  if (!points.length) return null;
  return (points.reduce((sum, p) => sum + p, 0) / points.length) * 10;
}

/** Junta a nota do consultor. `weight` vai de 0 a 1. Sem checklist, a área fica sem nota. */
export function finalGrade(checklist: number | null, consultant: number | null, weight: number): number | null {
  if (checklist === null || consultant === null) return checklist;
  return checklist * (1 - weight) + consultant * weight;
}

/** Uma casa decimal. A folga compensa restos binários: 6,95 vira 7,0 e não 6,9. */
const round = (grade: number) => Math.round(grade * 10 + 1e-9) / 10;

/** O nível usa a nota já arredondada, para combinar com o número da tela. */
export function level(grade: number): Level {
  const shown = round(grade);
  if (shown < 4) return 'critico';
  return shown < 7 ? 'desenvolvimento' : 'estruturado';
}

export const formatGrade = (grade: number | null) => (grade === null ? 'Sem nota' : round(grade).toFixed(1).replace('.', ','));

/** Lê a nota digitada: vazio = sem nota; `undefined` = inválida. Aceita vírgula ou ponto. */
export function parseGrade(text: string): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  if (!/^\d{1,2}(\.\d)?$/.test(clean)) return undefined;
  const value = Number(clean);
  return value <= 10 ? value : undefined;
}

export interface AreaResult {
  area: Area;
  checklist: number | null;
  grade: number | null;
  answered: number;
  total: number;
}

export interface RadarResult {
  areas: AreaResult[];
  overall: number | null;
  answered: number;
  total: number;
}

/** Todas as perguntas da área foram respondidas com "Não se aplica". Diferente de área ainda por responder. */
export const notApplicable = (a: AreaResult) => a.total > 0 && a.answered === a.total && a.checklist === null;

/** Nota da área em texto, separando "Não se aplica" de "Sem nota". */
export const formatAreaGrade = (a: AreaResult) => (notApplicable(a) ? ANSWERS.nao_se_aplica : formatGrade(a.grade));

/** Pontas do gráfico: sai a área que não se aplica em nenhuma das avaliações mostradas. */
export const radarAxes = (...lists: AreaResult[][]): Area[] =>
  AREA_IDS.filter((area) => lists.some((list) => list.some((a) => a.area === area && !notApplicable(a))));

/**
 * Linhas do gráfico. A área que não se aplica é pulada, ligando as vizinhas; a que falta responder
 * interrompe a linha, para não parecer zero. Com menos de três áreas não há figura, só pontos.
 */
export function radarOutline(list: AreaResult[]): { segments: [Area, Area][]; closed: boolean } {
  const used = list.filter((a) => !notApplicable(a));
  if (used.length < 3) return { segments: [], closed: false };
  const segments = used.flatMap((a, i): [Area, Area][] => {
    const next = used[(i + 1) % used.length];
    return a.grade !== null && next.grade !== null ? [[a.area, next.area]] : [];
  });
  return { segments, closed: segments.length === used.length };
}

/** "Não se aplica" conta como respondida, mas fica fora da nota. */
export function radarResult(
  answers: { area: Area; resposta: Answer | null }[],
  consultantGrades: { area: Area; nota: number }[],
  weight: number,
): RadarResult {
  const areas = AREA_IDS.map((area): AreaResult => {
    const own = answers.filter((a) => a.area === area).map((a) => a.resposta);
    const checklist = checklistGrade(own);
    const consultant = consultantGrades.find((g) => g.area === area)?.nota ?? null;
    return { area, checklist, grade: finalGrade(checklist, consultant, weight), answered: own.filter(Boolean).length, total: own.length };
  });
  const grades = areas.map((a) => a.grade).filter((g) => g !== null);
  return {
    areas,
    overall: grades.length ? grades.reduce((sum, g) => sum + g, 0) / grades.length : null,
    answered: areas.reduce((sum, a) => sum + a.answered, 0),
    total: areas.reduce((sum, a) => sum + a.total, 0),
  };
}

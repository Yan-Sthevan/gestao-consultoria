import { describe, expect, it } from 'vitest';
import { AREA_IDS, checklistGrade, finalGrade, formatAreaGrade, formatGrade, level, parseGrade, radarAxes, radarOutline, radarResult, type Answer, type Area } from '../radar';

const area = (id: Area, ...answers: (Answer | null)[]) => answers.map((resposta) => ({ area: id, resposta }));

describe('nota do checklist', () => {
  it('soma Sim, Parcial e Não', () => {
    expect(checklistGrade(['sim', 'parcial', 'nao', 'sim'])).toBe(6.25);
  });
  it('deixa "Não se aplica" e sem resposta fora da conta', () => {
    expect(checklistGrade(['sim', 'nao', 'nao_se_aplica', null])).toBe(5);
  });
  it('fica sem nota quando nada conta, e zero quando tudo é Não', () => {
    expect(checklistGrade([])).toBeNull();
    expect(checklistGrade(['nao_se_aplica', null])).toBeNull();
    expect(checklistGrade(['nao', 'nao'])).toBe(0);
  });
});

describe('peso do consultor', () => {
  it('aplica o peso padrão e outros pesos', () => {
    expect(finalGrade(5, 10, 0.1)).toBeCloseTo(5.5);
    expect(finalGrade(5, 10, 0)).toBe(5);
    expect(finalGrade(5, 10, 1)).toBe(10);
  });
  it('considera a nota zero do consultor', () => {
    expect(finalGrade(5, 0, 0.1)).toBeCloseTo(4.5);
  });
  it('sem nota do consultor, vale só o checklist', () => {
    expect(finalGrade(5, null, 0.1)).toBe(5);
  });
  it('a nota do consultor sozinha não cria nota', () => {
    expect(finalGrade(null, 9, 0.1)).toBeNull();
  });
});

describe('nível e exibição', () => {
  it.each([
    [0, '0,0', 'critico'],
    [3.94, '3,9', 'critico'],
    [3.95, '4,0', 'desenvolvimento'],
    [4, '4,0', 'desenvolvimento'],
    [6.94, '6,9', 'desenvolvimento'],
    [6.95, '7,0', 'estruturado'],
    [7, '7,0', 'estruturado'],
    [10, '10,0', 'estruturado'],
  ])('%d aparece como %s', (grade, text, expected) => {
    expect(formatGrade(grade)).toBe(text);
    expect(level(grade)).toBe(expected);
  });
  it('arredonda para cima mesmo com resto binário', () => {
    expect(formatGrade(finalGrade(6.5, 9.5, 0.15))).toBe('7,0'); // 6,95
  });
  it('mostra "Sem nota"', () => {
    expect(formatGrade(null)).toBe('Sem nota');
  });
});

describe('resultado geral', () => {
  const answers = [...area('estrategia', 'sim', 'sim'), ...area('financeiro', 'parcial', 'nao_se_aplica'), ...area('pessoas', null, 'nao_se_aplica')];
  it('faz a média só das áreas com nota', () => {
    expect(radarResult(answers, [{ area: 'pessoas', nota: 9 }], 0.1).overall).toBe(7.5);
  });
  it('usa o valor completo na média, sem arredondar cada área antes', () => {
    const r = radarResult([...area('estrategia', 'sim', 'nao', 'nao'), ...area('financeiro', 'sim', 'nao', 'nao')], [], 0.1);
    expect(r.overall).toBeCloseTo(10 / 3, 10);
  });
  it('conta "Não se aplica" como respondida', () => {
    const r = radarResult(answers, [], 0.1);
    expect(r.areas.find((a) => a.area === 'pessoas')).toMatchObject({ grade: null, answered: 1, total: 2 });
    expect([r.answered, r.total]).toEqual([5, 6]);
  });
  it('sem respostas, não há nota geral', () => {
    expect(radarResult(area('estrategia', null), [], 0.1).overall).toBeNull();
  });
});

describe('nota digitada', () => {
  it('aceita vírgula, ponto e vazio', () => {
    expect([parseGrade('7,5'), parseGrade('7.5'), parseGrade(' 10 '), parseGrade('0'), parseGrade('')]).toEqual([7.5, 7.5, 10, 0, null]);
  });
  it('recusa o que está fora da escala', () => {
    expect([parseGrade('10,1'), parseGrade('11'), parseGrade('-1'), parseGrade('7,55'), parseGrade('abc')]).toEqual(Array(5).fill(undefined));
  });
});

describe('desenho do radar', () => {
  /** Todas as áreas com "Sim", menos as indicadas. */
  const areas = (changes: Partial<Record<Area, (Answer | null)[]>> = {}) =>
    radarResult(AREA_IDS.flatMap((id) => area(id, ...(changes[id] ?? ['sim' as const]))), [], 0.1).areas;
  const skip = (...ids: Area[]) => areas(Object.fromEntries(ids.map((id) => [id, ['nao_se_aplica', 'nao_se_aplica']])));

  it.each(AREA_IDS)('fecha sem a ponta de %s quando ela não se aplica', (id) => {
    expect(radarAxes(skip(id))).toEqual(AREA_IDS.filter((a) => a !== id));
    expect(radarOutline(skip(id)).closed).toBe(true);
  });
  it('fecha até restarem três áreas; com duas, só pontos', () => {
    expect(radarOutline(skip(...AREA_IDS.slice(3)))).toMatchObject({ closed: true, segments: { length: 3 } });
    expect(radarOutline(skip(...AREA_IDS.slice(2)))).toEqual({ closed: false, segments: [] });
  });
  it('área por responder mantém a ponta e a linha aberta', () => {
    const list = areas({ compras: ['nao_se_aplica', null] });
    expect(radarAxes(list)).toEqual(AREA_IDS);
    expect(radarOutline(list)).toMatchObject({ closed: false, segments: { length: 7 } });
  });
  it('na comparação, a ponta fica se a área vale em uma das avaliações', () => {
    expect(radarAxes(skip('compras'), areas())).toEqual(AREA_IDS);
    expect(radarAxes(skip('compras'), skip('compras', 'pessoas'))).not.toContain('compras');
  });
  it('separa "Não se aplica" de "Sem nota"', () => {
    const text = (list: ReturnType<typeof areas>) => formatAreaGrade(list.find((a) => a.area === 'compras')!);
    expect([text(skip('compras')), text(areas({ compras: [null] })), text(areas())]).toEqual(['Não se aplica', 'Sem nota', '10,0']);
  });
});

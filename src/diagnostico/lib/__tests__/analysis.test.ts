import { describe, expect, it } from 'vitest';
import { costItems, matrixItems, paginate, planProgress, quadrantOf } from '../analysis';

const finding = (id: string, impacto: number, esforco: number, custo_mensal: number | null = null, situacao: 'aberto' | 'em_tratamento' | 'resolvido' = 'aberto') => ({
  id,
  titulo: id,
  impacto,
  esforco,
  custo_mensal,
  situacao,
  criado_em: '2026-12-01T10:00:00Z',
});

describe('matriz de esforço e impacto', () => {
  it('separa os quadrantes nos limites: impacto 3 é alto, esforço 3 é baixo', () => {
    expect(quadrantOf({ impacto: 3, esforco: 3 })).toBe('primeiro');
    expect(quadrantOf({ impacto: 3, esforco: 4 })).toBe('planejar');
    expect(quadrantOf({ impacto: 2, esforco: 3 })).toBe('encaixar');
    expect(quadrantOf({ impacto: 2, esforco: 4 })).toBe('adiar');
  });
  it('numera por prioridade e deixa os resolvidos de fora', () => {
    const items = matrixItems([finding('c', 2, 1), finding('b', 5, 3), finding('r', 5, 1, null, 'resolvido'), finding('a', 5, 2)]);
    expect(items.map((i) => [i.number, i.id])).toEqual([[1, 'a'], [2, 'b'], [3, 'c']]);
  });
});

describe('custo dos problemas', () => {
  it('ordena, soma e ignora sem custo, custo zero e resolvidos', () => {
    const { items, total } = costItems([finding('b', 1, 1, 300), finding('a', 1, 1, 700), finding('x', 1, 1), finding('z', 1, 1, 0), finding('r', 1, 1, 9999, 'resolvido')]);
    expect(total).toBe(1000);
    expect(items.map((i) => [i.id, i.cumulative])).toEqual([['a', 0.7], ['b', 1]]);
  });
  it('fecha em 100% com centavos', () => {
    const { items, total } = costItems([finding('a', 1, 1, 0.1), finding('b', 1, 1, 0.2), finding('c', 1, 1, 0.3)]);
    expect(total).toBe(0.6);
    expect(items.at(-1)!.cumulative).toBe(1);
  });
  it('sem nenhum custo, fica vazio', () => expect(costItems([finding('a', 1, 1)])).toEqual({ items: [], total: 0 }));
});

it('andamento: conta por status, com atrasadas só entre as abertas', () => {
  const action = (situacao: 'a_fazer' | 'em_andamento' | 'concluida', prazo: string | null) => ({ situacao, prazo });
  expect(
    planProgress([action('a_fazer', '2026-12-01'), action('a_fazer', null), action('em_andamento', '2026-12-26'), action('concluida', '2026-01-01')], '2026-12-27'),
  ).toEqual([
    { status: 'concluida', count: 1, late: 0 },
    { status: 'em_andamento', count: 1, late: 1 },
    { status: 'a_fazer', count: 2, late: 1 },
  ]);
});

it('páginas do PDF: sem perder nem repetir itens', () => {
  expect(paginate([1, 2, 3, 4, 5, 6], 2, 3)).toEqual([[1, 2], [3, 4, 5], [6]]);
  expect(paginate([1, 2], 2)).toEqual([[1, 2]]);
  expect(paginate([], 2)).toEqual([[]]);
});

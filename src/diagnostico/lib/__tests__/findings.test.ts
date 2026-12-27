import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Action } from '../findings';

/* Banco simulado: registra as chamadas e devolve o que cada teste definir. */
const calls: unknown[][] = [];
let results: Record<string, { data?: unknown; error?: unknown }> = {};

vi.mock('../supabase', () => {
  const query = (table: string) => {
    let op = 'select';
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'returns', 'single']) chain[m] = () => chain;
    for (const m of ['insert', 'update', 'delete'])
      chain[m] = (value: unknown) => {
        op = m;
        calls.push([m, table, value]);
        return chain;
      };
    chain.in = (_column: string, value: unknown) => (calls.push(['in', table, value]), chain);
    chain.then = (resolve: (r: unknown) => void) => resolve({ data: null, error: null, ...results[`${op} ${table}`] });
    return chain;
  };
  return {
    supabase: {
      from: query,
      rpc: async (name: string) => (calls.push(['rpc', name]), { error: null, ...results[`rpc ${name}`] }),
      storage: { from: () => ({ remove: async (p: string[]) => (calls.push(['foto', p]), { error: null }) }) },
    },
  };
});

const f = await import('../findings');
const { parseMoney, moneyInput } = await import('../money');
const { deleteObservation } = await import('../observations');
const { errorMessage } = await import('../errors');

beforeEach(() => {
  calls.length = 0;
  results = {};
});

describe('prioridade dos problemas', () => {
  const make = (id: string, impacto: number, esforco: number, situacao: 'aberto' | 'resolvido' = 'aberto', criado_em = '1') => ({ id, impacto, esforco, situacao, criado_em });
  it('maior impacto e, no empate, menor esforço', () => {
    const list = [make('c', 3, 1), make('b', 5, 4), make('a', 5, 2), make('d', 1, 1)];
    expect(f.sortFindings(list).map((x) => x.id).join('')).toBe('abcd');
  });
  it('resolvidos no fim, mesmo com impacto maior; empate total pelo mais antigo', () => {
    const list = [make('c', 5, 1, 'resolvido'), make('b', 2, 2, 'aberto', '2'), make('a', 2, 2, 'aberto', '1')];
    expect(f.sortFindings(list).map((x) => x.id).join('')).toBe('abc');
  });
});

describe('ações', () => {
  const make = (id: string, prazo: string | null, situacao: 'a_fazer' | 'concluida' = 'a_fazer') => ({ id, prazo, situacao, criado_em: id });
  it('por prazo, sem prazo depois, concluídas no fim', () => {
    const list = [make('d', '2026-01-01', 'concluida'), make('c', null), make('b', '2026-03-01'), make('a', '2026-02-01')];
    expect(f.sortActions(list).map((x) => x.id).join('')).toBe('abcd');
  });
  it('atrasa só depois do dia do prazo, e nunca se concluída ou sem prazo', () => {
    expect(f.isLate(make('a', '2026-02-01'), '2026-02-01')).toBe(false);
    expect(f.isLate(make('a', '2026-02-01'), '2026-02-02')).toBe(true);
    expect(f.isLate(make('a', '2026-02-01', 'concluida'), '2026-02-02')).toBe(false);
    expect(f.isLate(make('a', null), '2026-02-02')).toBe(false);
  });
});

describe('evidências', () => {
  const evidence = { id: 'e', resposta_id: 'q', observacao_id: null, observacoes: null };
  const measurement = (resposta: string | null) => [{ nome: 'Inicial', respostas: [{ id: 'q', area: 'compras', texto: 'Conta o estoque?', resposta }] }] as never;
  it('avisa quando a resposta deixou de ser um problema', () => {
    expect(f.describeEvidence(evidence, measurement('parcial'))).toMatchObject({ origin: 'Radar: Parcial', review: false });
    expect(f.describeEvidence(evidence, measurement('sim')).review).toBe(true);
    expect(f.describeEvidence(evidence, measurement(null))).toMatchObject({ origin: 'Radar: Sem resposta', review: true });
  });
  it('inclui só as que faltam', async () => {
    results['select evidencias'] = { data: [{ id: 'e', resposta_id: 'q', observacao_id: null }] };
    await f.addEvidence('a', 'd', [{ type: 'resposta', id: 'q' }, { type: 'observacao', id: 'o' }]);
    expect(calls).toEqual([['insert', 'evidencias', [{ achado_id: 'a', diagnostico_id: 'd', resposta_id: null, observacao_id: 'o' }]]]);
  });
});

describe('envio repetido do problema', () => {
  const fields = { titulo: 'T', area: 'compras' as const, causa: null, custo_mensal: null, impacto: 1, esforco: 1 };
  it('iguala o problema já gravado ao que está na tela', async () => {
    results['rpc criar_achado'] = { error: { code: '23505' } };
    results['select evidencias'] = { data: [{ id: 'velha', resposta_id: 'x', observacao_id: null }] };
    await f.createFinding('a', 'd', fields, [{ type: 'observacao', id: 'o' }]);
    expect(calls.map((c) => c.slice(0, 2).join(' '))).toEqual(['rpc criar_achado', 'update achados', 'insert evidencias', 'delete evidencias', 'in evidencias']);
    expect(calls.at(-1)![2]).toEqual(['velha']);
  });
  it('repassa os outros erros', async () => {
    results['rpc criar_achado'] = { error: { code: 'P0001' } };
    await expect(f.createFinding('a', 'd', fields, [])).rejects.toMatchObject({ code: 'P0001' });
    expect(calls).toHaveLength(1);
  });
});

it('mensagens do banco falam em problema, sem tocar no título digitado', () => {
  const text = (message: string) => errorMessage({ code: 'P0001', message });
  expect(text('O achado precisa ter pelo menos uma evidência.')).toBe('O problema precisa ter pelo menos uma evidência.');
  expect(text('Esta é a única evidência do problema “Lixo achado no pátio”.')).toContain('“Lixo achado no pátio”');
});

describe('excluir observação ligada a problema', () => {
  const observation = { id: 'o', area: 'compras' as const, texto: 'x', criado_em: '', foto_caminho: 'f.jpg' };
  const linked = (n: number) => ({ data: [{ achados: { titulo: 'Estoque', evidencias: Array.from({ length: n }, (_, id) => ({ id })) } }] });
  it('recusa antes de apagar a foto se for a única evidência', async () => {
    results['select evidencias'] = linked(1);
    const error = await deleteObservation(observation).catch((e) => e);
    expect(errorMessage(error)).toContain('única evidência do problema “Estoque”');
    expect(calls).toEqual([]);
  });
  it('recusa antes de apagar a foto se houver ações', async () => {
    results['select evidencias'] = { data: [] };
    results['select acoes'] = { data: [{ id: 'a' }] };
    expect(errorMessage(await deleteObservation(observation).catch((e) => e))).toContain('Exclua as ações antes');
    expect(calls).toEqual([]);
  });
  it('permite se houver outra', async () => {
    results['select acoes'] = { data: [] };
    results['select evidencias'] = linked(2);
    await deleteObservation(observation);
    expect(calls.map((c) => c[0])).toEqual(['foto', 'delete']);
  });
});

describe('custo mensal', () => {
  it('lê reais e recusa o que for ambíguo', () => {
    expect(['', '1500', '1.500', '1.500,50', 'R$ 20,5', '0'].map(parseMoney)).toEqual([null, 1500, 1500, 1500.5, 20.5, 0]);
    expect(['1.5', '10,555', '-3', 'abc', '1,500.00'].map(parseMoney)).toEqual(Array(5).fill(undefined));
  });
  it('volta para o campo sem mudar o valor', () => {
    for (const v of [0, 1500, 1500.5, 100.05]) expect(parseMoney(moneyInput(v))).toBe(v);
  });
});

describe('ações de uma origem', () => {
  const list = [
    { id: '1', achado_id: null, resposta_id: 'q', observacao_id: null },
    { id: '2', achado_id: null, resposta_id: null, observacao_id: 'q' },
    { id: '3', achado_id: 'q', resposta_id: null, observacao_id: null },
  ] as Action[];
  it('grava só a coluna da origem', async () => {
    await f.createAction('a', { type: 'resposta', id: 'q' }, { o_que: 'x' } as never);
    expect(calls).toEqual([['insert', 'acoes', { id: 'a', resposta_id: 'q', o_que: 'x' }]]);
  });
  it('repetir o envio atualiza, e só refaz a ação se a origem mudou', async () => {
    const ops = () => calls.filter(([op]) => op !== 'in').map(([op]) => op);
    results = { 'insert acoes': { error: { code: '23505' } }, 'update acoes': { data: [{ id: 'a' }] } };
    await f.createAction('a', { type: 'resposta', id: 'q' }, { o_que: 'x' } as never);
    expect(ops()).toEqual(['insert', 'update']);
    calls.length = 0;
    results = { 'insert acoes': { error: { code: '23505' } }, 'update acoes': { data: [] } };
    // O banco simulado recusa também o segundo insert: o erro precisa aparecer.
    await expect(f.createAction('a', { type: 'observacao', id: 'o' }, { o_que: 'x' } as never)).rejects.toBeTruthy();
    expect(ops()).toEqual(['insert', 'update', 'delete', 'insert']);
  });
  it('acha a causa da ação só no próprio problema', () => {
    const causas_possiveis = [{ id: 'k', categoria: 'metodo' as const, texto: 'x' }];
    expect(f.causeOf({ causa_id: 'k' }, { causas_possiveis })?.id).toBe('k');
    expect(f.causeOf({ causa_id: 'k' }, { causas_possiveis: [] })).toBeUndefined();
    expect(f.causeOf({ causa_id: null }, { causas_possiveis })).toBeUndefined();
  });
  it('não mistura resposta, observação e problema', () => {
    expect(f.actionsOf(list, { type: 'resposta', id: 'q' }).map((a) => a.id)).toEqual(['1']);
    expect(f.actionsOf(list, { type: 'observacao', id: 'q' }).map((a) => a.id)).toEqual(['2']);
    expect(f.actionsOf(null, { type: 'resposta', id: 'q' })).toEqual([]);
  });
});

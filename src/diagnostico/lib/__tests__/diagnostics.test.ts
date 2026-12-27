import { describe, expect, it } from 'vitest';
import { evolution, gradeOf, groupByCompany, suggestName } from '../companies';
import { formatDate, today } from '../dates';
import { summarize, withClientNames, type DiagnosticRow, type DiagnosticSummary } from '../diagnostics';
import { errorMessage } from '../errors';

describe('datas', () => {
  it('usa o dia local, mesmo tarde da noite', () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('mostra no formato brasileiro', () => {
    expect(formatDate('2026-12-27')).toBe('27/12/2026');
  });
});

describe('nome do cliente', () => {
  const row: DiagnosticRow = { id: '1', cliente_id: 'c1', cliente_nome: 'Nome antigo', tipo: 'inicial', situacao: 'em_andamento', data: '2026-12-27', peso_consultor: 0.1, criado_em: '' };
  it('usa o nome atual do Orçamento', () => {
    expect(withClientNames([row], [{ id: 'c1', name: 'Nome novo' }])[0]).toMatchObject({ clientName: 'Nome novo', clientMissing: false });
  });
  it('usa a cópia quando o cliente foi excluído', () => {
    expect(withClientNames([row], [])[0]).toMatchObject({ clientName: 'Nome antigo', clientMissing: true });
  });
});

describe('mensagens de erro', () => {
  it('traduz os casos conhecidos e nunca mostra o texto original', () => {
    expect(errorMessage({ code: 'invalid_credentials' })).toBe('E-mail ou senha incorretos.');
    expect(errorMessage({ code: '23503', message: 'x' })).toMatch(/cliente não existe mais/);
    expect(errorMessage(new TypeError('Failed to fetch'))).toMatch(/Sem conexão/);
    expect(errorMessage(new Error('some internal detail'))).toBe('Não foi possível concluir. Tente de novo.');
  });
});

describe('resumo do diagnóstico', () => {
  const row = { id: '1', cliente_id: 'c', cliente_nome: 'C', clientName: 'C', clientMissing: false, tipo: 'inicial' as const, situacao: 'em_andamento' as const, data: '2026-01-10', peso_consultor: 0.5, criado_em: '1' };
  const open = {
    id: 'm', nome: 'Janeiro', data: '2026-01-10', criado_em: '1', situacao: 'em_andamento' as const, peso_consultor: null,
    notas_consultor: [{ area: 'estrategia' as const, nota: 0 }],
    respostas: [{ area: 'estrategia' as const, resposta: 'sim' as const }],
  };
  it('aberto, usa o peso atual do diagnóstico', () => {
    const s = summarize({ ...row, medicoes: [open] });
    expect([s.name, s.situacao, s.result?.overall]).toEqual(['Janeiro', 'em_andamento', 5]);
  });
  it('concluído, mantém o peso guardado, mesmo se o campo do diagnóstico não foi atualizado', () => {
    const s = summarize({ ...row, medicoes: [{ ...open, situacao: 'concluida', peso_consultor: 0.1 }] });
    expect([s.situacao, s.result?.overall]).toEqual(['concluido', 9]);
  });
  it('sem Radar, usa o tipo como nome e não tem nota', () => {
    expect(summarize({ ...row, medicoes: [] })).toMatchObject({ name: 'Inicial', result: null, situacao: 'em_andamento' });
  });
});

describe('por empresa', () => {
  const make = (id: string, company: string, data: string, overall: number | null, financeiro: number | null = null) =>
    ({ id, cliente_id: company, clientName: company, clientMissing: false, data, criado_em: id, result: { overall, areas: [{ area: 'financeiro', grade: financeiro }] } }) as unknown as DiagnosticSummary;
  const list = [make('1', 'A', '2026-01-01', 3, 2), make('2', 'B', '2026-05-01', 5), make('3', 'A', '2026-09-01', null), make('4', 'A', '2026-04-01', 6)];
  it('agrupa, com a avaliação mais recente primeiro', () => {
    expect(groupByCompany(list).map((c) => [c.id, c.diagnostics.map((d) => d.id).join('')])).toEqual([['A', '341'], ['B', '2']]);
  });
  it('a evolução vai do mais antigo ao mais novo, sem os que não têm nota', () => {
    const points = evolution(groupByCompany(list)[0]);
    expect(points.map((d) => d.id)).toEqual(['1', '4']);
    expect(points.map((d) => gradeOf(d, 'financeiro'))).toEqual([2, null]);
  });
  it('sugere o nome pelo mês, sem trocar o dia 1º de mês', () => {
    expect(suggestName('2026-12-01')).toBe('Dezembro de 2026');
    expect(suggestName('2027-03-31')).toBe('Março de 2027');
    expect(suggestName('')).toBe('');
  });
});

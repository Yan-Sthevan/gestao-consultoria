import { describe, expect, it } from 'vitest';
import { formatDate, today } from '../dates';
import { latestGrade, withClientNames, type DiagnosticRow } from '../diagnostics';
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
  const row: DiagnosticRow = { id: '1', cliente_id: 'c1', cliente_nome: 'Nome antigo', tipo: 'inicial', situacao: 'em_andamento', data: '2026-12-27', peso_consultor: 0.1 };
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

describe('nota na lista', () => {
  const base = { nome: 'x', notas_consultor: [{ area: 'estrategia' as const, nota: 0 }] };
  const first = { ...base, id: '1', data: '2026-01-10', criado_em: '2026-01-10T10:00:00Z', situacao: 'concluida' as const, peso_consultor: 0.1, respostas: [{ area: 'estrategia' as const, resposta: 'sim' as const }] };
  const second = { ...first, id: '2', data: '2026-04-10', criado_em: '2026-04-10T10:00:00Z', peso_consultor: null, situacao: 'em_andamento' as const };
  it('usa a medição mais recente e o peso do diagnóstico enquanto ela está aberta', () => {
    expect(latestGrade({ peso_consultor: 0.5, medicoes: [first, second] })).toBe(5);
  });
  it('a medição concluída mantém o peso guardado', () => {
    expect(latestGrade({ peso_consultor: 0.5, medicoes: [first] })).toBe(9);
  });
  it('sem medição, não há nota', () => {
    expect(latestGrade({ peso_consultor: 0.1, medicoes: [] })).toBeNull();
  });
});

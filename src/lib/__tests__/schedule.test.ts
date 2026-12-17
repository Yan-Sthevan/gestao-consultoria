import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Consultoria, DB } from '../types';
import { agenda, atrasadas, cobrancas, datasDoContrato, fimDoContrato, horasNoDia, nthWeekday, ocorrencias, textoFrequencia, totalEncontros } from '../schedule';
import { CONFIG_PADRAO } from '../catalog';

const base: Consultoria = {
  id: 'c1',
  clienteId: 'k1',
  titulo: 'Teste',
  status: 'andamento',
  inicio: '2026-12-01',
  fim: '',
  meses: 3,
  frequencia: 'semanal',
  diaSemana: 2,
  diaSemana2: 4,
  semanaDoMes: 1,
  horario: '09:00',
  duracaoH: 3,
  duracaoH2: 3,
  modalidade: 'presencial',
  escopo: [],
  valorMensal: 1000,
  diaVencimento: 10,
  orcamentoId: '',
  notas: '',
  cor: 0,
  linkKpi: '',
};
const cons = (x: Partial<Consultoria> = {}): Consultoria => ({ ...base, ...x });

const db = (x: Partial<DB> = {}): DB => ({
  versao: 1,
  exemplo: false,
  clientes: [{ id: 'k1', nome: 'Cliente', razaoSocial: '', cnpj: '', segmento: '', cidade: '', funcionarios: '', status: 'ativo', contatos: [], observacoes: '', criadoEm: '2026-01-01' }],
  consultorias: [],
  encontros: [],
  pagamentos: [],
  orcamentos: [],
  cadernos: [],
  folhas: [],
  config: structuredClone(CONFIG_PADRAO),
  ...x,
});

describe('agenda gerada pela frequência', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 10)); // terça, 15/12/2026
  });
  afterEach(() => vi.useRealTimers());

  it('acha o n-ésimo dia da semana do mês e o último', () => {
    expect(nthWeekday(2026, 11, 3, 1)).toBe('2026-12-02'); // 1ª quarta
    expect(nthWeekday(2026, 11, 3, 3)).toBe('2026-12-16'); // 3ª quarta
    expect(nthWeekday(2026, 11, 3, 5)).toBe('2026-12-30'); // última quarta
    expect(nthWeekday(2026, 1, 0, 5)).toBe('2026-02-22'); // último domingo de fev
  });

  it('semanal: todas as terças do período, a partir do início', () => {
    expect(ocorrencias(cons(), '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
    expect(ocorrencias(cons({ inicio: '2026-12-10' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-15', '2026-12-22', '2026-12-29']);
  });

  it('quinzenal mantém o passo de 14 dias mesmo com a janela começando no meio', () => {
    const c = cons({ frequencia: 'quinzenal' });
    expect(ocorrencias(c, '2026-12-01', '2027-01-31')).toEqual(['2026-12-01', '2026-12-15', '2026-12-29', '2027-01-12', '2027-01-26']);
    expect(ocorrencias(c, '2026-12-10', '2026-12-31')).toEqual(['2026-12-15', '2026-12-29']);
  });

  it('2× por semana junta os dois dias em ordem', () => {
    expect(ocorrencias(cons({ frequencia: 'duas' }), '2026-12-01', '2026-12-10')).toEqual(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10']);
  });

  it('mensal: 1ª quarta de cada mês', () => {
    const c = cons({ frequencia: 'mensal', diaSemana: 3, semanaDoMes: 1 });
    expect(ocorrencias(c, '2026-12-01', '2027-03-31')).toEqual(['2026-12-02', '2027-01-06', '2027-02-03', '2027-03-03']);
  });

  it('pausada não projeta nada de hoje em diante', () => {
    expect(ocorrencias(cons({ status: 'pausada' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-01', '2026-12-08']);
  });

  it('contrato: 4 semanas por mês × meses de encontros', () => {
    const c = cons();
    expect(totalEncontros(c)).toBe(12);
    const datas = datasDoContrato(c);
    expect(datas).toHaveLength(12);
    expect(datas[0]).toBe('2026-12-01');
    expect(fimDoContrato(c)).toBe(datas[11]);
    expect(totalEncontros(cons({ frequencia: 'duas', meses: 6 }))).toBe(48);
    expect(totalEncontros(cons({ frequencia: 'quinzenal', meses: 3 }))).toBe(6);
  });

  it('agenda troca a ocorrência pelo encontro registrado e marca remarcação', () => {
    const c = cons({ fim: '2026-12-31' });
    const d = db({
      consultorias: [c],
      encontros: [{ id: 'e1', consultoriaId: 'c1', origem: '2026-12-08', data: '2026-12-09', horario: '14:00', status: 'realizado', pauta: '', notas: 'ok', proximosPassos: '' }],
    });
    const ev = agenda(d, '2026-12-01', '2026-12-16');
    expect(ev.map((e) => [e.data, e.situacao])).toEqual([
      ['2026-12-01', 'pendente'],
      ['2026-12-09', 'realizado'],
      ['2026-12-15', 'previsto'],
    ]);
    expect(ev[1].remarcado).toBe(true);
    expect(ev[1].horario).toBe('14:00');
  });

  it('textos da frequência', () => {
    expect(textoFrequencia(cons())).toBe('Toda terça · 09:00');
    expect(textoFrequencia(cons({ diaSemana: 6 }))).toBe('Todo sábado · 09:00');
    expect(textoFrequencia(cons({ frequencia: 'quinzenal', diaSemana: 4 }))).toBe('Quinta, a cada 15 dias · 09:00');
    expect(textoFrequencia(cons({ frequencia: 'mensal', diaSemana: 3, semanaDoMes: 5 }))).toBe('Última quarta do mês · 09:00');
    expect(textoFrequencia(cons({ frequencia: 'duas', diaSemana: 4, diaSemana2: 2 }))).toBe('Toda terça e quinta · 09:00');
  });

  it('horas no 2º dia da semana', () => {
    const c = cons({ frequencia: 'duas', duracaoH: 6, duracaoH2: 3 });
    expect(horasNoDia(c, '2026-12-15')).toBe(6); // terça
    expect(horasNoDia(c, '2026-12-17')).toBe(3); // quinta
  });
});

describe('mensalidades', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 10));
  });
  afterEach(() => vi.useRealTimers());

  it('uma por mês de contrato, a partir do mês de início', () => {
    const d = db({ consultorias: [cons({ inicio: '2026-10-05', meses: 3, fim: '2026-12-29' })] });
    expect(cobrancas(d, '2026-09')).toHaveLength(0);
    expect(cobrancas(d, '2026-10')).toHaveLength(1);
    expect(cobrancas(d, '2026-12')).toHaveLength(1);
    expect(cobrancas(d, '2027-01')).toHaveLength(0);
  });

  it('vencida e não paga = atrasada; paga = pago; o vencimento respeita o fim do mês', () => {
    const c = cons({ inicio: '2026-10-05', meses: 6, fim: '2027-03-30', diaVencimento: 31 });
    const d = db({ consultorias: [c], pagamentos: [{ id: 'p1', consultoriaId: 'c1', competencia: '2026-10', valor: 900, pagoEm: '2026-10-20' }] });
    const out = cobrancas(d, '2026-11');
    expect(out[0].vencimento).toBe('2026-11-30');
    expect(out[0].situacao).toBe('atrasado');
    const pago = cobrancas(d, '2026-10')[0];
    expect(pago.situacao).toBe('pago');
    expect(pago.valor).toBe(900); // vale o valor registrado na baixa
    expect(cobrancas(d, '2026-12')[0].situacao).toBe('aberto'); // vence dia 31
    expect(atrasadas(d).map((x) => x.competencia)).toEqual(['2026-11']);
  });

  it('planejada não gera cobrança', () => {
    const d = db({ consultorias: [cons({ status: 'planejada' })] });
    expect(cobrancas(d, '2026-12')).toHaveLength(0);
  });
});

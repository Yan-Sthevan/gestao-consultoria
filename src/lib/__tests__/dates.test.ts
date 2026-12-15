import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, addMonths, diffDays, fmtData, fmtExtenso, relativo, startOfWeek, weekday } from '../dates';

describe('datas', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15, 10)); // terça, 15/12/2026
  });
  afterEach(() => vi.useRealTimers());

  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29'); // bissexto
  });

  it('soma meses sem pular para o mês seguinte no fim do mês', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-08-31', 1)).toBe('2026-09-30');
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15');
  });

  it('não sofre com o horário de verão (diferença em dias inteiros)', () => {
    expect(diffDays('2026-01-01', '2026-12-31')).toBe(364);
    expect(diffDays('2026-12-31', '2026-01-01')).toBe(-364);
  });

  it('semana começa na segunda', () => {
    expect(weekday('2026-12-15')).toBe(2);
    expect(startOfWeek('2026-12-15')).toBe('2026-12-14');
    expect(startOfWeek('2026-12-20')).toBe('2026-12-14'); // domingo fecha a semana
  });

  it('formata datas', () => {
    expect(fmtData('2026-12-05')).toBe('05/12/2026');
    expect(fmtExtenso('2026-12-05')).toBe('5 de dezembro de 2026');
    expect(fmtData('')).toBe('—');
  });

  it('fala a data relativa a hoje', () => {
    expect(relativo('2026-12-15')).toBe('hoje');
    expect(relativo('2026-12-16')).toBe('amanhã');
    expect(relativo('2026-12-14')).toBe('ontem');
    expect(relativo('2026-12-18')).toBe('sexta-feira');
    expect(relativo('2026-12-10')).toBe('há 5 dias');
    expect(relativo('2026-12-25')).toBe('em 10 dias');
  });
});

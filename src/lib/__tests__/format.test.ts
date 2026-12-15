import { describe, expect, it } from 'vitest';
import { fmtMoeda, iniciais, lerMoeda, normalizar, normalizarUrl } from '../format';

describe('formatos', () => {
  it('lê valores em reais do jeito brasileiro', () => {
    expect(lerMoeda('1.000,50')).toBe(1000.5);
    expect(lerMoeda('1000,5')).toBe(1000.5);
    expect(lerMoeda('1.000')).toBe(1000);
    expect(lerMoeda('1000.50')).toBe(1000.5);
    expect(lerMoeda('R$ 12.345,67')).toBe(12345.67);
    expect(lerMoeda('')).toBe(0);
  });
  it('mostra valores como 1.000,00', () => {
    expect(fmtMoeda(1000)).toBe('1.000,00');
    expect(fmtMoeda(NaN)).toBe('0,00');
  });
  it('outros', () => {
    expect(iniciais('Yan Begnini')).toBe('YB');
    expect(iniciais('Casa de Móveis')).toBe('CM');
    expect(normalizar('Açúcar')).toBe('acucar');
    expect(normalizarUrl('kpi.empresa.com')).toBe('https://kpi.empresa.com');
    expect(normalizarUrl('http://a.b')).toBe('http://a.b');
  });
});

import { describe, expect, it } from 'vitest';
import { CONFIG_PADRAO } from '../catalog';
import { capacidade, descreverFormato, encontrosNoContrato, faixaPorFuncionarios, horasEscopo, nomeFaixa, numFuncionarios, prazoInicial, sugestoesNoPrazo, valorPorMes } from '../horas';
import type { Cliente, Config } from '../types';

const cfg = (x: Partial<Config> = {}): Config => ({ ...structuredClone(CONFIG_PADRAO), ...x });

describe('horas do escopo', () => {
  it('soma itens do catálogo com o fator e itens próprios sem fator', () => {
    const c = cfg();
    const cat = c.catalogo[0];
    const [a, b] = cat.itens;
    const ha = cat.horas[a];
    const hb = cat.horas[b];
    expect(horasEscopo(c, [{ frente: cat.id, itens: [a, b] }])).toBe(ha + hb);
    expect(horasEscopo(c, [{ frente: cat.id, itens: [a, b] }], 2)).toBe((ha + hb) * 2);
    expect(horasEscopo(c, [{ frente: cat.id, itens: [a, 'Só deste cliente'], horas: { 'Só deste cliente': 5 } }], 2)).toBe(ha * 2 + 5);
  });

  it('porte pelo número de funcionários', () => {
    const faixas = [{ ate: 10, fator: 1 }, { ate: 20, fator: 1.3 }, { ate: null, fator: 1.6 }];
    expect(numFuncionarios({ funcionarios: '40 a 50' } as Cliente)).toBe(40);
    expect(numFuncionarios({ funcionarios: '' } as Cliente)).toBeNull();
    expect(faixaPorFuncionarios(faixas, 10)).toBe(0);
    expect(faixaPorFuncionarios(faixas, 11)).toBe(1);
    expect(faixaPorFuncionarios(faixas, 500)).toBe(2);
    expect(nomeFaixa(faixas, 0)).toBe('Até 10 funcionários');
    expect(nomeFaixa(faixas, 1)).toBe('11 a 20 funcionários');
    expect(nomeFaixa(faixas, 2)).toBe('Acima de 20 funcionários');
  });
});

describe('formatos', () => {
  it('encontros e capacidade pela base de 4 semanas por mês', () => {
    expect(encontrosNoContrato('semanal', 6)).toBe(24);
    expect(encontrosNoContrato('duas', 6)).toBe(48);
    expect(encontrosNoContrato('quinzenal', 6)).toBe(12);
    expect(encontrosNoContrato('mensal', 6)).toBe(6);
    expect(capacidade({ frequencia: 'semanal', horas: 3, horas2: 3 }, 6)).toBe(72);
    expect(capacidade({ frequencia: 'duas', horas: 6, horas2: 3 }, 6)).toBe(216);
  });

  it('descreve os turnos', () => {
    expect(descreverFormato({ frequencia: 'duas', horas: 3, horas2: 6 })).toBe('1 dia inteiro + 1 meio período por semana');
    expect(descreverFormato({ frequencia: 'duas', horas: 3, horas2: 3 })).toBe('2 meios períodos por semana');
    expect(descreverFormato({ frequencia: 'quinzenal', horas: 6, horas2: 6 })).toBe('1 dia inteiro a cada 15 dias');
    expect(descreverFormato({ frequencia: 'mensal', horas: 4, horas2: 4 })).toBe('1 encontro de 4h por mês');
  });

  it('sugestões cobrem as horas, da menor sobra para a maior', () => {
    const s = sugestoesNoPrazo(100, 6);
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(5);
    for (const x of s) expect(x.total).toBeGreaterThanOrEqual(99.5);
    expect(sugestoesNoPrazo(0, 6)).toEqual([]);
    // 2 dias inteiros por semana em 2 meses = 96h: 500h não cabe
    expect(sugestoesNoPrazo(500, 2)).toEqual([]);
    expect(prazoInicial(500, 2)).toBeGreaterThan(2);
  });

  it('valor por mês usa o preço do turno quando existe', () => {
    const c = cfg({ valorHora: 200, valorMeioPeriodo: 500, valorDiaria: 900 });
    expect(valorPorMes(c, { frequencia: 'semanal', horas: 3, horas2: 3 })).toBe(2000);
    expect(valorPorMes(c, { frequencia: 'duas', horas: 6, horas2: 3 })).toBe(5600);
    expect(valorPorMes(c, { frequencia: 'mensal', horas: 4, horas2: 4 })).toBe(800);
    expect(valorPorMes(cfg({ valorHora: 0, valorMeioPeriodo: 600, valorDiaria: 0 }), { frequencia: 'mensal', horas: 2, horas2: 2 })).toBe(400);
  });
});

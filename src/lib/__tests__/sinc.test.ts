import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { aplicar, diferencas, iguais, semMudancas } from '../sinc';
import { CONFIG_PADRAO } from '../catalog';
import type { DB } from '../types';

const vazio = (): DB => ({ versao: 1, exemplo: false, clientes: [], consultorias: [], encontros: [], pagamentos: [], orcamentos: [], cadernos: [], folhas: [], config: structuredClone(CONFIG_PADRAO) });
const pg = (id: string, valor = 100) => ({ id, consultoriaId: 'c', competencia: '2026-12', valor, pagoEm: '' });

describe('iguais', () => {
  it('ignora ordem das chaves e chaves undefined', () => {
    expect(iguais({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(iguais({ a: 1, x: undefined }, { a: 1 })).toBe(true);
    expect(iguais({ a: 1 }, { a: 2 })).toBe(false);
    expect(iguais([1, 2], [2, 1])).toBe(false);
    expect(iguais(null, {})).toBe(false);
  });
});

describe('diferenças e aplicação', () => {
  it('acha o que gravar e o que apagar', () => {
    const a = { ...vazio(), pagamentos: [pg('1'), pg('2')] };
    const b = produce(a, (d) => {
      d.pagamentos[0].valor = 200;
      d.pagamentos.splice(1, 1);
      d.pagamentos.push(pg('3'));
    });
    const m = diferencas(a, b);
    expect(m.colecoes.pagamentos?.gravar.map((r) => r.id)).toEqual(['1', '3']);
    expect(m.colecoes.pagamentos?.apagar).toEqual(['2']);
    expect(m.config).toBe(false);
  });

  it('sem mudanças quando o conteúdo é igual, mesmo vindo do banco com chaves em outra ordem', () => {
    const a = { ...vazio(), pagamentos: [pg('1')] };
    const b = { ...vazio(), config: a.config, pagamentos: [{ pagoEm: '', valor: 100, id: '1', competencia: '2026-12', consultoriaId: 'c' }] };
    expect(semMudancas(diferencas(a, b))).toBe(true);
  });

  it('o que mudou aqui vence sobre o servidor, registro a registro', () => {
    const base = { ...vazio(), pagamentos: [pg('1'), pg('2')] };
    const local = produce(base, (d) => void (d.pagamentos[0].valor = 111));
    const remoto = produce(base, (d) => {
      d.pagamentos[1].valor = 222;
      d.pagamentos.push(pg('9'));
    });
    const out = aplicar(diferencas(base, local), remoto, local);
    expect(out.pagamentos.map((p) => [p.id, p.valor])).toEqual([
      ['1', 111],
      ['2', 222],
      ['9', 100],
    ]);
    expect(remoto.pagamentos[0].valor).toBe(100); // não mexe na versão de origem
  });

  it('desfazer: aplicar a diferença de volta restaura só o que a alteração mexeu', () => {
    const antes = { ...vazio(), pagamentos: [pg('1'), pg('2')] };
    const depois = produce(antes, (d) => void d.pagamentos.splice(0, 1));
    const mais = produce(depois, (d) => void (d.pagamentos[0].valor = 555));
    const out = aplicar(diferencas(depois, antes), mais, antes);
    expect(out.pagamentos.map((p) => [p.id, p.valor]).sort()).toEqual([
      ['1', 100],
      ['2', 555],
    ]);
  });
});

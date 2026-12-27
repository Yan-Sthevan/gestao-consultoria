import { describe, expect, it } from 'vitest';
import { CATEGORY_IDS, type Cause } from '../causes';
import { fishbone, WIDTH, wrap } from '../fishbone';

const cause = (categoria: Cause['categoria'], id: string, texto = 'Sem contagem mensal'): Cause => ({ id, categoria, texto });

describe('quebra de linhas', () => {
  it('quebra entre palavras e nunca passa do limite', () => {
    expect(wrap('Compra sem pedido nem aprovação', 12)).toEqual(['Compra sem', 'pedido nem', 'aprovação']);
    expect(wrap('ab  cd ', 5)).toEqual(['ab cd']);
  });
  it('corta palavras maiores que a linha, sem perder letras', () => {
    expect(wrap('oi abcdefghijk xy', 4)).toEqual(['oi', 'abcd', 'efgh', 'ijk', 'xy']);
  });
});

describe('diagrama de Ishikawa', () => {
  const full = CATEGORY_IDS.flatMap((c) => Array.from({ length: 5 }, (_, i) => cause(c, `${c}${i}`, 'Pedido feito por telefone sem registro e sem conferência na entrada do depósito nem na saída para a loja da matriz agora')));
  it('põe três categorias em cima e três embaixo, mesmo sem causas', () => {
    const { bones, spine } = fishbone('Estoque', []);
    expect(bones.map((b) => b.tip.y < spine)).toEqual([true, true, true, false, false, false]);
    expect(bones.every((b) => !b.causes.length)).toBe(true);
  });
  it('guarda cada causa na sua categoria', () => {
    const { bones } = fishbone('Estoque', [cause('ambiente', 'a'), cause('metodo', 'm')]);
    expect(bones.filter((b) => b.causes.length).map((b) => [b.category, b.causes[0].id])).toEqual([['metodo', 'm'], ['ambiente', 'a']]);
  });
  it('cresce para caber tudo, sem cruzar a linha central nem sobrepor causas', () => {
    const { bones, spine, height } = fishbone('Estoque', full);
    for (const b of bones) {
      const up = b.tip.y < spine;
      const texts = b.causes.map((c) => ({ start: c.textY - 14, end: c.lineY }));
      texts.forEach((t, i) => i && expect(t.start).toBeGreaterThan(texts[i - 1].end));
      expect(up ? texts.at(-1)!.end < spine : texts[0].start > spine).toBe(true);
      expect(texts[0].start).toBeGreaterThanOrEqual(0);
      expect(up || texts.at(-1)!.end < b.labelY).toBe(true);
      expect(b.labelY).toBeLessThan(height);
    }
  });
  it('encurta um título muito longo e o mantém dentro do desenho', () => {
    const { head } = fishbone('Processo de compras '.repeat(10), []);
    expect(head.lines).toHaveLength(5);
    expect(head.lines[4]).toMatch(/…$/);
    expect(head.x + head.width).toBeLessThanOrEqual(WIDTH);
    expect(head.y).toBeGreaterThanOrEqual(0);
  });
});

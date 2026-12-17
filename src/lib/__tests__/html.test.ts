import { describe, expect, it } from 'vitest';
import { contarPalavras, textoDe, textoParaHtml } from '../html';

describe('texto das folhas', () => {
  it('tira as marcas e separa os blocos', () => {
    expect(textoDe('<h2>Pauta</h2><p>Fluxo de <strong>caixa</strong></p><ul><li>DRE</li><li>A&amp;B</li></ul>')).toBe('Pauta Fluxo de caixa DRE A&B');
  });
  it('conta palavras', () => {
    expect(contarPalavras('')).toBe(0);
    expect(contarPalavras('<p><br></p>')).toBe(0);
    expect(contarPalavras('<p>um dois</p><p>três</p>')).toBe(3);
  });
  it('texto colado vira parágrafos, sem marcas', () => {
    expect(textoParaHtml('a <b>\n\nc')).toBe('<p>a &lt;b&gt;</p><p><br></p><p>c</p>');
  });
});

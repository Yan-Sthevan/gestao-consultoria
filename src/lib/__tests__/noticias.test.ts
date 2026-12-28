import { describe, expect, it } from 'vitest';
import { decodificar, enxugar, juntar, lerFeed, lerPagina, podeAbrir, semMarcas } from '../../../supabase/functions/noticias/rss';

const feed = (itens: string) => `<?xml version="1.0"?><rss><channel><title>Jornal</title>${itens}</channel></rss>`;

describe('leitura dos feeds', () => {
  it('InfoMoney: resumo sem foto nem assinatura, texto completo sem "Leia também"', () => {
    const [n] = lerFeed(feed(`<item><title>Dólar &#8220;sobe&#8221;</title><link>https://x.com/a</link>
      <pubDate>Mon, 28 Dec 2026 14:31:28 +0000</pubDate>
      <description><![CDATA[<p><img src="f.jpg" data-image-caption="<p>Legenda</p>" />Resumo da notícia</p>
<p>The post <a href="https://x.com/a">Dólar</a> appeared first on <a href="https://x.com">InfoMoney</a>.</p>]]></description>
      <content:encoded><![CDATA[<p>Um</p><p class="wp-block-infomoney-blocks-infomoney-read-more"><div><div><div>Leia também</div><div><a href="b"><div><h3>Outra</h3></div></a></div></div></div></p><p>Dois</p><p>The post <a href="https://x.com/a">Dólar</a> appeared first on <a href="https://x.com">InfoMoney</a>.</p>]]></content:encoded></item>`));
    expect(n).toMatchObject({ titulo: 'Dólar “sobe”', resumo: 'Resumo da notícia', html: '<p>Um</p><p>Dois</p>', data: '2026-12-28T14:31:28.000Z' });
  });

  it('PEGN: resumo do subtítulo e matéria da descrição, em parágrafos', () => {
    const [n] = lerFeed(feed(`<item><title>T</title><atom:subtitle><![CDATA[Sub]]></atom:subtitle><link>https://x.com/p</link><description><![CDATA[ <img src="f.png" /><br /> ]]>
<![CDATA[ Um
Leia também
Dois
Quer ter acesso a conteúdos exclusivos da PEGN? É só clicar aqui e assinar! ]]></description></item>`));
    expect(n).toMatchObject({ resumo: 'Sub', html: '<p>Um</p>\n<p>Dois</p>' });
  });

  it('Startups: tira a legenda da foto do resumo e a assinatura do texto', () => {
    const foto = '<div><figure><img src="f"/><figcaption>Fulano (Imagem: Divulgação)</figcaption></figure></div>';
    const [n] = lerFeed(feed(`<item><title>T</title><link>https://x.com/s</link><description><![CDATA[${foto}<p>Resumo</p>]]></description><content:encoded><![CDATA[${foto}<p>Um</p><p></p><p>O post <a href="t">T</a> apareceu primeiro em <a href="s">Startups</a>.</p>]]></content:encoded></item>`));
    expect(n).toMatchObject({ resumo: 'Resumo', html: '<p>Um</p>' });
  });

  it('GKPB: tira a assinatura', () => {
    const [n] = lerFeed(feed('<item><title>T</title><link>https://x.com/g</link><description><![CDATA[<p>Resumo</p>\n<p>Publicado por <a href="g">GKPB</a> em <a href="h">T</a></p>]]></description></item>'));
    expect(n).toMatchObject({ resumo: 'Resumo', html: '' });
  });

  it('enxuga: sem fotos nem atributos, só o endereço dos links', () => {
    expect(enxugar('<p class="a">Oi <a class="b" href="https://x.com" rel="c">link</a><img alt="a > b" src="f"/></p><figure><img/></figure>')).toBe('<p>Oi <a href="https://x.com">link</a></p>');
  });

  it('enxuga: texto solto, com só a foto em <p>, vira parágrafos', () => {
    const a = 'a'.repeat(150);
    expect(enxugar(`${a}\n<p><img src="f"/></p>\n${a}`)).toBe(`<p>${a}</p>\n<p>${a}</p>`);
  });

  it('ignora item sem título ou com link que não é http', () => {
    expect(lerFeed(feed('<item><title>A</title><link>javascript:alert(1)</link></item><item><link>https://x.com</link></item>'))).toEqual([]);
    expect(lerFeed('<html>Acesso bloqueado</html>')).toEqual([]);
  });

  it('entidades e marcas', () => {
    expect(decodificar('A &amp; B &#8211; &#x43; &nada;')).toBe('A & B – C &nada;');
    expect(semMarcas('<p title="a > b">Oi</p>\n<p>você</p>')).toBe('Oi você');
  });
});

it('junta feeds sem repetir, mais recentes primeiro, até o limite', () => {
  const n = (titulo: string, data: string) => ({ id: titulo, titulo, data, resumo: '', html: '', link: 'https://x.com' });
  expect(juntar([[n('a', '2026-01-01'), n('b', '2026-01-03')], [n('a', '2026-01-01'), n('c', '2026-01-02')]], 2).map((x) => x.titulo)).toEqual(['b', 'c']);
});

describe('texto da página do jornal', () => {
  const pagina = { endereco: 'https://www.bbc.com/portuguese/', inicio: '<main', blocos: /Paragraph_|subheading/ };

  it('só abre endereços do próprio jornal', () => {
    expect(podeAbrir('https://www.bbc.com/portuguese/articles/a?x=1', pagina)).toBe(true);
    for (const l of ['http://www.bbc.com/portuguese/a', 'https://www.bbc.com.mal.com/portuguese/', 'https://u@www.bbc.com/portuguese/', 'https://www.bbc.com/portuguese/../news', 'http://169.254.169.254/', 'nada']) expect(podeAbrir(l, pagina)).toBe(false);
  });

  it('fica com o texto e deixa menus, créditos e "mais lidas"', () => {
    const html = '<p class="Paragraph_x">Menu</p><main><p class="Copyright">Getty</p><p class="Paragraph_x" dir="ltr">Um <a class="k" href="/portuguese/b"><span>link</span></a></p><section><p class="fim">Mais lidas</p></section><h2 class="subheading">Sub</h2><p class="Paragraph_x">Dois</p></main>';
    expect(lerPagina(html, pagina, 'https://www.bbc.com/portuguese/a')).toBe('<p>Um <a href="https://www.bbc.com/portuguese/b">link</a></p>\n<h2>Sub</h2>\n<p>Dois</p>');
    expect(lerPagina('<div>mudou</div>', pagina, 'https://www.bbc.com/portuguese/a')).toBe('');
  });

  it('Adnews: só o que não tem classe, dentro do texto', () => {
    const adnews = { endereco: 'https://adnews.com.br/post/', inicio: '"prose prose-lg', blocos: /^\s*$/ };
    const html = '<p>Menu</p><div class="prose prose-lg"><p>Um</p><p></p><ul><li>a</li></ul></div><ul class="tags"><li>t</li></ul><p class="k">Rodapé</p>';
    expect(lerPagina(html, adnews, 'https://adnews.com.br/post/a')).toBe('<p>Um</p>\n<ul><li>a</li></ul>');
  });
});

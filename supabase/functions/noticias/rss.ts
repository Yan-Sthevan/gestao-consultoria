// Leitura dos feeds RSS dos jornais. Sem dependências e sem nada do Deno,
// para os testes do app (src/lib/__tests__/noticias.test.ts) rodarem este mesmo arquivo.

export type Noticia = {
  id: string;
  titulo: string;
  resumo: string;
  /** Texto completo em HTML, só quando o próprio jornal o coloca no feed. A página limpa antes de mostrar. */
  html: string;
  link: string;
  data: string;
};

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decodificar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (tudo, e: string) => {
    if (e[0] !== '#') return ENTIDADES[e.toLowerCase()] ?? tudo;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

/** Conteúdo de uma marca do item: CDATA (um ou mais blocos) vem como está, texto comum vem com entidades. */
function campo(item: string, marca: string): string {
  const m = item.match(new RegExp(`<${marca}(?:\\s[^>]*)?>([\\s\\S]*?)</${marca}>`));
  if (!m) return '';
  return m[1]
    .split(/(<!\[CDATA\[[\s\S]*?\]\]>)/)
    .map((t) => (t.startsWith('<![CDATA[') ? t.slice(9, -3) : decodificar(t)))
    .join('')
    .trim();
}

/** Tira as marcas respeitando aspas: o InfoMoney põe HTML dentro dos atributos das fotos. */
export function semMarcas(html: string): string {
  return decodificar(html.replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Tira o que não é da notícia: a assinatura do feed, os blocos "Leia também" e o convite para assinar. */
function semExtras(html: string): string {
  return html
    .replace(/<p class="wp-block-infomoney-blocks-infomoney-read-more">[\s\S]*?(?:<\/div>\s*){3}<\/p>/g, '')
    .replace(/<p>The post <a [\s\S]*?appeared first on [\s\S]*?<\/p>/g, '')
    .replace(/<p>Publicado por <a [\s\S]*?<\/p>/g, '')
    .replace(/^[ \t]*(?:Leia também:?|Quer ter acesso a conteúdos exclusivos d[ae] PEGN\?.*)[ \t]*$/gm, '')
    .trim();
}

/**
 * Deixa o texto leve para o Kindle: sem fotos nem atributos (só o endereço dos links),
 * e com parágrafos quando o jornal manda o texto separado apenas por quebras de linha.
 */
export function enxugar(html: string): string {
  const leve = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|figure|svg)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi, (_, fecha: string, marca: string, resto: string) => {
      const m = marca.toLowerCase();
      if (m === 'img' || m === 'source') return '';
      const href = m === 'a' && !fecha ? resto.match(/\shref=("[^"]*"|'[^']*')/i) : null;
      return `<${fecha}${m}${href ? ` href=${href[1]}` : ''}>`;
    })
    .trim();
  // o Brazil Journal põe só as fotos em <p> e deixa o texto solto
  const solto = semMarcas(leve.replace(/<(p|ul|ol|blockquote|h[1-6])>[\s\S]*?<\/\1>/g, ''));
  if (/<p>/.test(leve) && solto.length < 200) return leve.replace(/\s*\n\s*/g, '\n');
  return leve
    .split(/\n|<br>|<\/?p>/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/^<(h[1-6]|ul|ol|li|blockquote|div)>/.test(l) || /^<\/(ul|ol|blockquote|div)>/.test(l) ? l : `<p>${l}</p>`))
    .join('\n');
}

/** Onde está o texto na página do jornal, para os que mandam só o resumo no feed. */
export type Pagina = {
  /** Começo do endereço das notícias: a função não abre nada fora dele. */
  endereco: string;
  /** Trecho da página onde o texto começa. */
  inicio: string;
  /** Classe dos parágrafos, subtítulos, citações e listas que são da notícia (o resto é menu, anúncio, "mais lidas"). */
  blocos: RegExp;
};

export function podeAbrir(link: string, pagina: Pagina): boolean {
  try {
    const u = new URL(link);
    return !u.username && !u.port && (u.origin + u.pathname).startsWith(pagina.endereco);
  } catch {
    return false;
  }
}

/** Tira da página do jornal só o texto da notícia. Vazio se a página mudou de formato. */
export function lerPagina(html: string, pagina: Pagina, link: string): string {
  const i = html.indexOf(pagina.inicio);
  if (i < 0) return '';
  const corpo = html.slice(i).replace(/<(script|style|noscript|svg|figure)\b[\s\S]*?<\/\1>/gi, '');
  const partes: string[] = [];
  for (const [, marca, atributos, dentro] of corpo.matchAll(/<(p|h2|h3|ul|ol|blockquote)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
    if (!pagina.blocos.test(atributos) || !semMarcas(dentro)) continue;
    partes.push(`<${marca}>${dentro.replace(/<(\/?)(?:span|div|time)\b[^>]*>/g, '')}</${marca}>`);
  }
  if (!partes.some((p) => p.startsWith('<p>'))) return '';
  // links internos viram endereços completos
  const base = new URL(link).origin;
  return enxugar(partes.join('\n')).replace(/ href="\/(?!\/)/g, ` href="${base}/`);
}

function idDe(link: string): string {
  let h = 5381;
  for (let i = 0; i < link.length; i++) h = ((h * 33) ^ link.charCodeAt(i)) >>> 0;
  return 'n' + h.toString(36);
}

export function lerFeed(xml: string): Noticia[] {
  const saida: Noticia[] = [];
  for (const [, item] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)) {
    const link = campo(item, 'link');
    const fonte = campo(item, 'source');
    let titulo = semMarcas(campo(item, 'title'));
    // Google Notícias: "Título - Jornal", e a descrição só repete o título
    if (fonte && titulo.endsWith(` - ${fonte}`)) titulo = titulo.slice(0, -fonte.length - 3);
    if (!titulo || !/^https?:\/\//.test(link)) continue;
    const descricao = semExtras(campo(item, 'description'));
    // Revistas da Globo: o resumo vem no subtítulo, e a descrição traz a matéria inteira
    const subtitulo = semMarcas(campo(item, 'atom:subtitle'));
    const quando = new Date(campo(item, 'pubDate'));
    saida.push({
      id: idDe(link),
      titulo,
      resumo: fonte ? '' : subtitulo || semMarcas(descricao),
      html: enxugar(semExtras(campo(item, 'content:encoded')) || (subtitulo ? descricao : '')),
      link,
      data: isNaN(quando.getTime()) ? '' : quando.toISOString(),
    });
  }
  return saida;
}

/** Junta os feeds de um jornal: sem repetidas, mais recentes primeiro. */
export function juntar(listas: Noticia[][], limite: number): Noticia[] {
  const vistas = new Set<string>();
  return listas
    .flat()
    .filter((n) => !vistas.has(n.titulo) && vistas.add(n.titulo))
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, limite);
}

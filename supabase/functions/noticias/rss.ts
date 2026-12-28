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

/** Conteúdo de uma marca do item: CDATA vem como está, texto comum vem com entidades. */
function campo(item: string, marca: string): string {
  const m = item.match(new RegExp(`<${marca}(?:\\s[^>]*)?>([\\s\\S]*?)</${marca}>`));
  if (!m) return '';
  const cdata = m[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  return (cdata ? cdata[1] : decodificar(m[1])).trim();
}

/** Tira as marcas respeitando aspas: o InfoMoney põe HTML dentro dos atributos das fotos. */
export function semMarcas(html: string): string {
  return decodificar(html.replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Tira o que o WordPress acrescenta: a assinatura do feed e os blocos "Leia também". */
function semExtras(html: string): string {
  return html
    .replace(/<p class="wp-block-infomoney-blocks-infomoney-read-more">[\s\S]*?(?:<\/div>\s*){3}<\/p>/g, '')
    .replace(/<p>The post <a [\s\S]*?appeared first on [\s\S]*?<\/p>/g, '')
    .trim();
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
    const quando = new Date(campo(item, 'pubDate'));
    saida.push({
      id: idDe(link),
      titulo,
      resumo: fonte ? '' : semMarcas(semExtras(campo(item, 'description'))),
      html: semExtras(campo(item, 'content:encoded')),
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

/* HTML das folhas do caderno: só o que um editor simples precisa.
   Usado ao colar (texto vindo do Word, de sites, do e-mail) e ao abrir uma folha.
   A versão do Kindle (caderno/kindle/index.html) tem a mesma regra, escrita em ES5. */

/** Marcas que ficam. As outras são desembrulhadas (o texto fica, a marca sai). */
const PERMITIDAS = new Set(['P', 'BR', 'H2', 'H3', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'HR', 'A']);
/** Estas saem com tudo o que têm dentro. */
const DESCARTAR = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'FORM']);
/** Viram outra marca. */
const TROCAR: Record<string, string> = { DIV: 'P', H1: 'H2', H4: 'H3', H5: 'H3', H6: 'H3', STRIKE: 'S', DEL: 'S' };

function limparNo(origem: Node, destino: Node, doc: Document) {
  for (const n of Array.from(origem.childNodes)) {
    if (n.nodeType === 3) {
      destino.appendChild(doc.createTextNode(n.textContent ?? ''));
      continue;
    }
    if (n.nodeType !== 1) continue;
    const el = n as Element;
    const tag = TROCAR[el.tagName] ?? el.tagName;
    if (DESCARTAR.has(tag)) continue;
    if (!PERMITIDAS.has(tag)) {
      limparNo(el, destino, doc);
      continue;
    }
    // bloco dentro de bloco (ex.: <p> dentro de <li>) vira só o conteúdo
    if (tag === 'P' && destino.nodeType === 1 && /^(P|LI|H2|H3)$/.test((destino as Element).tagName)) {
      limparNo(el, destino, doc);
      continue;
    }
    const novo = doc.createElement(tag.toLowerCase());
    if (tag === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (/^(https?:|mailto:)/i.test(href.trim())) {
        novo.setAttribute('href', href.trim());
        novo.setAttribute('target', '_blank');
        novo.setAttribute('rel', 'noopener noreferrer');
      }
    }
    limparNo(el, novo, doc);
    if (tag === 'P' && !novo.firstChild) continue; // parágrafo vazio que sobrou de marcas mal aninhadas
    destino.appendChild(novo);
  }
}

/** Devolve o HTML só com as marcas do editor e sem atributos (os links ficam). */
export function limparHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const saida = doc.createElement('div');
  limparNo(doc.body, saida, doc);
  return saida.innerHTML;
}

/** Texto corrido de uma folha (prévia na lista e contagem de palavras). */
export function textoDe(html: string): string {
  return html
    .replace(/<(br|\/p|\/h[1-6]|\/li|\/blockquote)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function contarPalavras(html: string): number {
  const t = textoDe(html);
  return t ? t.split(' ').length : 0;
}

/** Texto puro colado: cada linha vira um parágrafo. */
export function textoParaHtml(texto: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return texto
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => `<p>${esc(l) || '<br>'}</p>`)
    .join('');
}

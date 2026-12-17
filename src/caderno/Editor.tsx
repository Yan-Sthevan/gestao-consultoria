import { useEffect, useRef, useState } from 'react';
import { limparHtml, textoParaHtml } from '../lib/html';

/* Editor de texto simples: parágrafos, títulos, negrito, itálico, sublinhado, listas e citação.
   O React não mexe no conteúdo do campo: o HTML entra uma vez (e quando muda em outro aparelho)
   e sai a cada digitação. Os comandos são os do próprio navegador (execCommand), que funcionam
   em todo lugar e já trazem o desfazer (Ctrl+Z) e os atalhos Ctrl+B, Ctrl+I e Ctrl+U. */

type Estado = { bloco: string; negrito: boolean; italico: boolean; sublinhado: boolean; lista: boolean; numerada: boolean };
const ESTADO0: Estado = { bloco: 'p', negrito: false, italico: false, sublinhado: false, lista: false, numerada: false };

function lerEstado(): Estado {
  const q = (c: string) => {
    try {
      return document.queryCommandState(c);
    } catch {
      return false;
    }
  };
  let bloco = 'p';
  try {
    bloco = String(document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, '');
  } catch {
    /* navegador sem suporte */
  }
  return { bloco, negrito: q('bold'), italico: q('italic'), sublinhado: q('underline'), lista: q('insertUnorderedList'), numerada: q('insertOrderedList') };
}

export function Editor({ folhaId, html, onChange, campo }: { folhaId: string; html: string; onChange: (folhaId: string, html: string) => void; campo: React.RefObject<HTMLDivElement | null> }) {
  const [estado, setEstado] = useState<Estado>(ESTADO0);
  const ultimo = useRef(html); // o último HTML que saiu daqui
  const digitouEm = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const aoMudar = useRef(onChange);
  aoMudar.current = onChange;
  const idAtual = useRef(folhaId); // a folha que está no campo (muda só depois de gravar a anterior)
  const meu = useRef<HTMLDivElement | null>(null);

  // `el`: o campo desta folha. Ao trocar de folha o campo já pode ser outro, por isso ele vem de fora.
  const enviar = (el: HTMLDivElement | null = meu.current) => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!el) return;
    // grava só as marcas do editor (o navegador às vezes deixa <span style> ao apagar ou colar)
    let h = limparHtml(el.innerHTML);
    if (h === '<br>' || h === '<p><br></p>') h = '';
    if (h === ultimo.current) return;
    ultimo.current = h;
    aoMudar.current(idAtual.current, h);
  };

  // Troca de folha: grava o que faltava da anterior e carrega a nova
  useEffect(() => {
    const el = meu.current;
    if (!el) return;
    idAtual.current = folhaId;
    el.innerHTML = limparHtml(html);
    ultimo.current = html;
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      /* ok */
    }
    return () => {
      if (timer.current) enviar(el);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folhaId]);

  // Mudou em outro aparelho: entra aqui se a pessoa não estiver digitando agora
  useEffect(() => {
    const el = meu.current;
    if (!el || html === ultimo.current) return;
    const digitando = document.activeElement === el && Date.now() - digitouEm.current < 4000;
    if (digitando || timer.current) return;
    el.innerHTML = limparHtml(html);
    ultimo.current = html;
  }, [html]);

  // Botões acesos conforme o cursor
  useEffect(() => {
    const ver = () => {
      const el = meu.current;
      const sel = document.getSelection();
      if (el && sel?.anchorNode && el.contains(sel.anchorNode)) setEstado(lerEstado());
    };
    document.addEventListener('selectionchange', ver);
    return () => document.removeEventListener('selectionchange', ver);
  }, []);

  // Ao fechar a aba, grava o que estiver esperando
  useEffect(() => {
    const agora = () => timer.current && enviar();
    window.addEventListener('pagehide', agora);
    return () => window.removeEventListener('pagehide', agora);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const digitou = () => {
    digitouEm.current = Date.now();
    // texto solto no começo (campo apagado inteiro e digitado de novo) vira parágrafo
    const el = meu.current;
    if (el?.firstChild?.nodeType === 3 && el.firstChild.textContent) document.execCommand('formatBlock', false, '<p>');
    clearTimeout(timer.current);
    timer.current = setTimeout(enviar, 400);
  };

  const cmd = (c: string, v?: string) => {
    meu.current?.focus();
    document.execCommand(c, false, v);
    setEstado(lerEstado());
    digitou();
  };
  const bloco = (tag: string) => cmd('formatBlock', estado.bloco === tag && tag !== 'p' ? '<p>' : `<${tag}>`);

  const colar = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const h = e.clipboardData.getData('text/html');
    const t = e.clipboardData.getData('text/plain');
    const limpo = h ? limparHtml(h) : textoParaHtml(t);
    if (limpo) document.execCommand('insertHTML', false, limpo);
    // o Chrome põe estilos nas marcas coladas; tira na hora
    meu.current?.querySelectorAll('[style]').forEach((n) => n.removeAttribute('style'));
    digitou();
  };

  const link = () => {
    const url = window.prompt('Endereço do link (https://…)');
    if (!url) return;
    cmd('createLink', /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`);
  };

  type B = { k: string; titulo: string; rotulo: React.ReactNode; on?: boolean; acao: () => void };
  const grupos: B[][] = [
    [
      { k: 'p', titulo: 'Texto', rotulo: 'Texto', on: !/^h[23]$|blockquote/.test(estado.bloco), acao: () => bloco('p') },
      { k: 'h2', titulo: 'Título', rotulo: 'Título', on: estado.bloco === 'h2', acao: () => bloco('h2') },
      { k: 'h3', titulo: 'Subtítulo', rotulo: 'Subtítulo', on: estado.bloco === 'h3', acao: () => bloco('h3') },
    ],
    [
      { k: 'b', titulo: 'Negrito (Ctrl+B)', rotulo: <b>N</b>, on: estado.negrito, acao: () => cmd('bold') },
      { k: 'i', titulo: 'Itálico (Ctrl+I)', rotulo: <i>I</i>, on: estado.italico, acao: () => cmd('italic') },
      { k: 'u', titulo: 'Sublinhado (Ctrl+U)', rotulo: <u>S</u>, on: estado.sublinhado, acao: () => cmd('underline') },
    ],
    [
      { k: 'ul', titulo: 'Lista com marcadores', rotulo: <Svg d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />, on: estado.lista, acao: () => cmd('insertUnorderedList') },
      { k: 'ol', titulo: 'Lista numerada', rotulo: <Svg d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />, on: estado.numerada, acao: () => cmd('insertOrderedList') },
      { k: 'q', titulo: 'Citação', rotulo: <Svg d="M3 21c3 0 7-1 7-8V5H3v7h4c0 4-2 6-4 6zM14 21c3 0 7-1 7-8V5h-7v7h4c0 4-2 6-4 6z" />, on: estado.bloco === 'blockquote', acao: () => bloco('blockquote') },
      { k: 'a', titulo: 'Link', rotulo: <Svg d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />, acao: link },
    ],
    [
      { k: 'x', titulo: 'Limpar formatação', rotulo: <Svg d="M4 7V4h16v3M5 20h6M13 4 8 20M15 15l5 5M20 15l-5 5" />, acao: () => cmd('removeFormat') },
      { k: 'z', titulo: 'Desfazer (Ctrl+Z)', rotulo: <Svg d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />, acao: () => cmd('undo') },
    ],
  ];

  return (
    <>
      <div className="cad-barra" role="toolbar" aria-label="Formatação">
        {grupos.map((g, i) => (
          <div className="cad-barra-grupo" key={i}>
            {g.map((b) => (
              <button
                key={b.k}
                type="button"
                className={b.on ? 'on' : undefined}
                title={b.titulo}
                aria-label={b.titulo}
                aria-pressed={b.on}
                // mousedown sem foco: a seleção do texto continua onde estava
                onMouseDown={(e) => e.preventDefault()}
                onClick={b.acao}
              >
                {b.rotulo}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div
        ref={(n) => {
          meu.current = n;
          campo.current = n;
        }}
        className="cad-texto"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Texto da folha"
        data-vazio="Escreva aqui…"
        spellCheck
        onInput={digitou}
        onFocus={(e) => {
          // campo vazio: começa com um parágrafo, para o texto não ficar solto
          const el = e.currentTarget;
          if (el.innerHTML !== '') return;
          el.innerHTML = '<p><br></p>';
          const r = document.createRange();
          r.setStart(el.firstChild!, 0);
          r.collapse(true);
          const sel = document.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(r);
        }}
        onBlur={(e) => {
          if (e.currentTarget.innerHTML === '<p><br></p>') e.currentTarget.innerHTML = '';
          if (timer.current) enviar();
        }}
        onPaste={colar}
        onKeyDown={(e) => {
          // Tab dentro de lista: sobe ou desce um nível
          if (e.key === 'Tab' && (estado.lista || estado.numerada)) {
            e.preventDefault();
            cmd(e.shiftKey ? 'outdent' : 'indent');
          }
        }}
      />
    </>
  );
}

function Svg({ d }: { d: string }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

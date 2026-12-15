import { useSyncExternalStore } from 'react';

/* Tema claro, escuro ou o do sistema. A escolha fica neste aparelho; index.html aplica
   a classe antes do app carregar, para a tela não piscar em branco. */

export type Tema = 'claro' | 'escuro' | 'sistema';
const CHAVE = 'yb-gestao:tema';
const escuroNoSistema = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

const ler = (): Tema => {
  try {
    const t = localStorage.getItem(CHAVE);
    return t === 'claro' || t === 'escuro' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
};

let tema: Tema = typeof window !== 'undefined' ? ler() : 'sistema';
const ouvintes = new Set<() => void>();

function aplicar() {
  const escuro = tema === 'escuro' || (tema === 'sistema' && escuroNoSistema());
  document.documentElement.classList.toggle('dark', escuro);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#141414' : '#FAFAFA');
}

export function setTema(t: Tema) {
  tema = t;
  try {
    if (t === 'sistema') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, t);
  } catch {
    /* modo privado */
  }
  aplicar();
  ouvintes.forEach((f) => f());
}

/** Claro → escuro → automático → claro… */
export const proximoTema = (t: Tema): Tema => (t === 'claro' ? 'escuro' : t === 'escuro' ? 'sistema' : 'claro');
export const NOME_TEMA: Record<Tema, string> = { claro: 'Tema claro', escuro: 'Tema escuro', sistema: 'Tema automático (do sistema)' };

export const useTema = () =>
  useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => tema,
  );

if (typeof window !== 'undefined') {
  aplicar();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => tema === 'sistema' && aplicar());
  // outra aba trocou o tema
  window.addEventListener('storage', (e) => {
    if (e.key !== CHAVE) return;
    tema = ler();
    aplicar();
    ouvintes.forEach((f) => f());
  });
}

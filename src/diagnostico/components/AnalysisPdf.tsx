import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { formatDate } from '../lib/dates';
import { useDiagnostic } from '../pages/DiagnosticLayout';

/** Uma página do PDF: um gráfico, ou a continuação de uma lista longa. */
export interface PdfPage {
  key: string;
  title: string;
  body: ReactNode;
}

/**
 * Fora da área do app e invisível na tela: só aparece ao imprimir, no lugar dela.
 * Sem margem no papel, o navegador não acrescenta endereço e data nas bordas.
 */
export function AnalysisPdf({ pages }: { pages: PdfPage[] }) {
  const { diagnostic, measurement } = useDiagnostic();
  if (!pages.length) return null;
  return createPortal(
    <div className="hidden print:block print:[print-color-adjust:exact]">
      <style>{'@page{size:A4 landscape;margin:0}@media print{#root{display:none}html,body{background:#fff}}'}</style>
      {pages.map((page) => (
        <section key={page.key} className="flex h-[209mm] flex-col overflow-hidden bg-white px-[14mm] pt-[12mm] pb-[9mm] not-last:break-after-page">
          <header className="flex items-end justify-between gap-8 border-b border-ink pb-4">
            <h1 className={`font-serif wrap-anywhere ${page.title.length > 60 ? 'text-2xl' : 'text-4xl'}`}>{page.title}</h1>
            <p className="max-w-[45%] shrink-0 text-right">
              <span className="line-clamp-2 font-semibold wrap-anywhere">{diagnostic.clientName}</span>
              <span className="text-sm text-muted">
                Diagnóstico de {formatDate(diagnostic.data)}
                {measurement?.situacao === 'em_andamento' && ', em andamento'}
              </span>
            </p>
          </header>
          <div className="flex min-h-0 flex-1 flex-col justify-center py-5">{page.body}</div>
          <footer className="text-sm text-muted">
            <span className="mr-2 font-serif text-lg text-ink">Yan Begnini</span>
            Estratégia e Gestão
          </footer>
        </section>
      ))}
    </div>,
    document.body,
  );
}

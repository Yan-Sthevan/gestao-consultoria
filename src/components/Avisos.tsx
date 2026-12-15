import { useEffect, useSyncExternalStore } from 'react';
import { Button, Modal } from './ui';
import { Icon } from './Icon';

/* Janelas de confirmação e avisos do próprio app, no lugar de window.confirm e alert.
   As funções podem ser chamadas de qualquer lugar; <Avisos /> (montado no App) desenha. */

interface Pergunta {
  titulo: string;
  texto: string;
  ok: string;
  perigo: boolean;
  responder: (sim: boolean) => void;
}
interface Toast {
  id: number;
  texto: string;
  desfazer?: () => void;
}

let pergunta: Pergunta | null = null;
let toasts: Toast[] = [];
let estado: { pergunta: Pergunta | null; toasts: Toast[] } = { pergunta, toasts };
const ouvintes = new Set<() => void>();
const mudou = () => {
  estado = { pergunta, toasts };
  ouvintes.forEach((f) => f());
};
let proximo = 1;

/** Pergunta com botões Cancelar / `ok`. Resolve true se a pessoa confirmar. */
export function confirmar(texto: string, opcoes: { titulo?: string; ok?: string; perigo?: boolean } = {}): Promise<boolean> {
  pergunta?.responder(false);
  return new Promise((resolve) => {
    pergunta = {
      titulo: opcoes.titulo ?? 'Confirmar',
      texto,
      ok: opcoes.ok ?? 'Confirmar',
      perigo: opcoes.perigo ?? false,
      responder: (sim) => {
        pergunta = null;
        mudou();
        resolve(sim);
      },
    };
    mudou();
  });
}

/** Aviso rápido no canto da tela; com `desfazer`, mostra o botão Desfazer. Some sozinho. */
export function avisar(texto: string, desfazer?: () => void) {
  const id = proximo++;
  toasts = [...toasts.slice(-2), { id, texto, desfazer }];
  mudou();
  setTimeout(() => fechar(id), desfazer ? 8000 : 4500);
}

function fechar(id: number) {
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  mudou();
}

const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
};

export function Avisos() {
  const { pergunta: p, toasts: lista } = useSyncExternalStore(assinar, () => estado);

  // Ctrl+Z desfaz o último aviso com desfazer
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return;
      const alvo = e.target as HTMLElement;
      if (alvo.closest('input, textarea, select, [contenteditable]')) return;
      const t = [...toasts].reverse().find((x) => x.desfazer);
      if (!t) return;
      e.preventDefault();
      t.desfazer!();
      fechar(t.id);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  return (
    <>
      {p && (
        <Modal
          title={p.titulo}
          onClose={() => p.responder(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => p.responder(false)}>Cancelar</Button>
              <Button variant={p.perigo ? 'danger' : 'primary'} onClick={() => p.responder(true)} autoFocus>
                {p.ok}
              </Button>
            </>
          }
        >
          <p className="pergunta-texto">{p.texto}</p>
        </Modal>
      )}
      <div className="toasts" role="status" aria-live="polite">
        {lista.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.texto}</span>
            {t.desfazer && (
              <button
                type="button"
                className="toast-desfazer"
                onClick={() => {
                  t.desfazer!();
                  fechar(t.id);
                }}
              >
                <Icon name="undo" size={14} /> Desfazer
              </button>
            )}
            <button type="button" className="toast-x" aria-label="Fechar aviso" onClick={() => fechar(t.id)}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}

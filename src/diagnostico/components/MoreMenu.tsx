import { Ellipsis } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Um link ou botão do menu. */
export const menuItem = 'flex min-h-11 w-full items-center rounded-lg px-3 text-left hover:bg-paper disabled:opacity-60';

/** Botão "⋯" com as opções menos usadas. Escolher uma opção, tocar fora ou teclar Esc fecha. `inSidebar`: no computador, abre para a direita. */
export function MoreMenu({ inSidebar, children }: { inSidebar?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-label="Mais opções"
        aria-expanded={open}
        className="grid size-11 place-items-center rounded-xl text-muted hover:bg-paper hover:text-ink"
        onClick={() => setOpen(!open)}
      >
        <Ellipsis size={22} aria-hidden="true" />
      </button>
      {open && (
        <div className={`absolute top-full right-0 z-30 mt-1 w-64 rounded-xl border border-line bg-white p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.08)] ${inSidebar ? 'md:right-auto md:left-0' : ''}`} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

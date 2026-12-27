import { Link, Outlet } from 'react-router-dom';
import { dismissNotice, useNotices } from '../lib/notices';

export function Layout() {
  const notices = useNotices();
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2">
          <Link to="/" className="flex min-h-11 items-center font-serif text-xl">
            YB&nbsp;<span className="text-accent-ink">Diagnóstico</span>
          </Link>
          {/* Sair fica no gestão, que confere se há alterações dele ainda não enviadas. */}
          <a href="../" className="flex min-h-11 items-center px-3 text-muted hover:text-ink">
            Ir para a Gestão
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        {notices.map((notice) => (
          <div key={notice} role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-bad-bg px-4 py-2 text-bad">
            {notice}
            <button type="button" className="min-h-11 shrink-0 underline" onClick={() => dismissNotice(notice)}>
              Fechar
            </button>
          </div>
        ))}
        <Outlet />
      </main>
    </>
  );
}

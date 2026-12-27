import { Link, Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-2">
          <Link to="/" className="flex min-h-11 items-center font-serif text-xl">
            YB&nbsp;<span className="text-accent-ink">Diagnóstico</span>
          </Link>
          {/* Sair fica no gestão, que confere se há alterações dele ainda não enviadas. */}
          <a href="../" className="flex min-h-11 items-center px-3 text-muted hover:text-ink">
            Ir para a Gestão
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}

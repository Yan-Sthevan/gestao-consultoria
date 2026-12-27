import { Link, Outlet, useMatch } from 'react-router-dom';
import { menuItem, MoreMenu } from './MoreMenu';
import { Notices } from './Notices';

/** Fora de um diagnóstico: só o topo, sem menu. */
export function Layout() {
  const company = useMatch('/empresas/:cliente')?.params.cliente;
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex min-h-15 max-w-5xl items-center justify-between pr-2 pl-4">
          <Link to="/" className="flex min-h-11 items-center font-serif text-xl">
            YB&nbsp;<span className="text-accent-ink">Diagnóstico</span>
          </Link>
          <MoreMenu>
            {company && (
              <Link to={`/empresas/${encodeURIComponent(company)}/dados`} className={menuItem}>
                Exportar ou excluir dados
              </Link>
            )}
            <Link to="/copias" className={menuItem}>
              Cópias de segurança
            </Link>
            {/* Sair fica no gestão, que confere se há alterações dele ainda não enviadas. */}
            <a href="../" className={menuItem}>
              Ir para a Gestão
            </a>
          </MoreMenu>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5 md:py-8">
        <Notices />
        <Outlet />
      </main>
    </>
  );
}

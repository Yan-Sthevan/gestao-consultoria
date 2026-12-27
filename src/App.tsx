import { lazy, Suspense, useEffect, useState } from 'react';
import { useRota } from './lib/router';
import { sair, tentarDeNovo, useDB, useMeta } from './lib/store';
import { Carregando, Login, NovaSenha } from './pages/Acesso';
import { agenda, atrasadas } from './lib/schedule';
import { addDays, hoje } from './lib/dates';
import { iniciais } from './lib/format';
import { NOME_TEMA, proximoTema, setTema, useTema } from './lib/tema';
import { Icon } from './components/Icon';
import { ErroTela } from './components/ErroTela';
import { Avisos, confirmar } from './components/Avisos';
import Painel from './pages/Painel';

// As outras telas só são baixadas quando abertas: o app abre mais rápido.
const Clientes = lazy(() => import('./pages/Clientes'));
const ClienteDetalhe = lazy(() => import('./pages/ClienteDetalhe'));
const Consultorias = lazy(() => import('./pages/Consultorias'));
const ConsultoriaDetalhe = lazy(() => import('./pages/ConsultoriaDetalhe'));
const Orcamentos = lazy(() => import('./pages/Orcamentos'));
const OrcamentoEditor = lazy(() => import('./pages/OrcamentoEditor'));
const OrcamentoImprimir = lazy(() => import('./pages/OrcamentoImprimir'));
const Financeiro = lazy(() => import('./pages/Financeiro'));
const Configuracoes = lazy(() => import('./pages/Configuracoes'));

export default function App() {
  const rota = useRota();
  const db = useDB();
  const meta = useMeta();
  const tema = useTema();
  const [menu, setMenu] = useState(false);
  const [sec, id, acao] = rota;

  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [rota.join('/')]);

  // Modo nuvem: login antes de tudo
  if (meta.sessao === 'verificando') return <Carregando texto="" />;
  if (meta.sessao === 'fora') return <Login />;
  if (meta.sessao === 'recuperacao') return <NovaSenha />;
  if (meta.sinc === 'carregando' && !db.clientes.length && !db.consultorias.length) return <Carregando />;
  if (meta.sinc === 'erro' && !db.config.nome) return <Carregando texto="Não foi possível falar com o servidor. Verifique a internet." />;

  // Documento de impressão ocupa a tela toda, sem menu
  if (sec === 'orcamentos' && id && acao === 'imprimir')
    return (
      <ErroTela chave={rota.join('/')} telaCheia>
        <Suspense fallback={null}>
          <OrcamentoImprimir id={id} />
        </Suspense>
      </ErroTela>
    );

  const pendentes = agenda(db, addDays(hoje(), -30), addDays(hoje(), -1)).filter((e) => e.situacao === 'pendente').length;
  const enviados = db.orcamentos.filter((o) => o.status === 'enviado').length;
  const emAtraso = atrasadas(db).length;

  type Item = { k: string; label: string; icon: string; n?: number; alert?: boolean; href?: string };
  const grupos: { nome: string; itens: Item[] }[] = [
    {
      nome: 'Acompanhar',
      itens: [
        { k: '', label: 'Painel', icon: 'painel' },
        { k: 'consultorias', label: 'Consultorias', icon: 'consultorias', n: pendentes, alert: true },
        { k: 'caderno', label: 'Caderno', icon: 'caderno', href: './caderno/' },
        { k: 'consultoria', label: 'Central da consultoria', icon: 'diagnostico', href: './consultoria/' },
      ],
    },
    {
      nome: 'Comercial',
      itens: [
        { k: 'clientes', label: 'Clientes', icon: 'clientes' },
        { k: 'orcamentos', label: 'Orçamentos', icon: 'orcamentos', n: enviados },
      ],
    },
    {
      nome: 'Administração',
      itens: [
        { k: 'financeiro', label: 'Financeiro', icon: 'financeiro', n: emAtraso, alert: true },
        { k: 'configuracoes', label: 'Configurações', icon: 'config' },
      ],
    },
  ];

  let pagina;
  switch (sec) {
    case undefined:
      pagina = <Painel />;
      break;
    case 'clientes':
      pagina = id ? <ClienteDetalhe id={id} /> : <Clientes />;
      break;
    case 'consultorias':
      pagina = id ? <ConsultoriaDetalhe id={id} /> : <Consultorias />;
      break;
    case 'orcamentos':
      pagina = id ? <OrcamentoEditor id={id} /> : <Orcamentos />;
      break;
    case 'financeiro':
      pagina = <Financeiro />;
      break;
    case 'configuracoes':
      pagina = <Configuracoes />;
      break;
    default:
      pagina = <Painel />;
  }

  return (
    <div className={`shell ${menu ? 'menu-open' : ''}`}>
      <div className="topbar">
        <span className="brand-mark">YB</span>
        <button type="button" onClick={() => setMenu(true)} aria-label="Abrir menu">
          <Icon name="menu" size={20} />
        </button>
      </div>
      <aside className="sidebar" onClick={(e) => (e.target as HTMLElement).closest('a') && setMenu(false)}>
        <div>
          <a className="brand" href="#/">
            <span className="brand-mark">YB</span>
            <span className="brand-text">
              <span className="brand-name">{db.config.nome}</span>
              <span className="brand-sub">Gestão</span>
            </span>
          </a>
          <svg className="brand-line" width="120" height="8" viewBox="0 0 300 12" aria-hidden="true">
            <path d="M4 8 C 80 2, 160 2, 296 6" fill="none" stroke="var(--copper)" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
        <nav aria-label="Menu principal" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {grupos.map((g) => (
            <div className="nav-group" key={g.nome}>
              <p className="nav-label">{g.nome}</p>
              {g.itens.map((it) => (
                <a key={it.k} href={it.href ?? `#/${it.k}`} className={`nav-item ${(sec ?? '') === it.k ? 'on' : ''}`} aria-current={(sec ?? '') === it.k ? 'page' : undefined}>
                  <Icon name={it.icon} size={16} />
                  <span>{it.label}</span>
                  {!!it.n && <span className={`nav-count ${it.alert ? 'alert' : ''}`}>{it.n}</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div style={{ marginTop: 'auto' }}>
          {meta.sinc !== 'local' && (
            <p className={`sinc ${meta.sinc}`} title={meta.erro || undefined} role="status">
              <i />
              {meta.sinc === 'salvando' || meta.sinc === 'carregando'
                ? 'Salvando…'
                : meta.sinc === 'pendente'
                  ? 'Sem internet · salvo neste aparelho'
                  : meta.sinc === 'erro'
                    ? <>Não sincronizou · <button type="button" onClick={tentarDeNovo}>tentar de novo</button></>
                    : 'Salvo na nuvem'}
            </p>
          )}
          <div className="sidebar-foot" style={{ marginTop: 0 }}>
            <span className="avatar">{iniciais(db.config.nome)}</span>
            <span className="who">
              {db.config.nome}
              <small title={meta.email}>{meta.email || db.config.assinatura}</small>
            </span>
            <button type="button" className="tema-btn" onClick={() => setTema(proximoTema(tema))} aria-label={`${NOME_TEMA[tema]}. Trocar`} title={`${NOME_TEMA[tema]} · clique para trocar`}>
              <Icon name={tema === 'claro' ? 'sun' : tema === 'escuro' ? 'moon' : 'monitor'} size={15} />
            </button>
            {meta.email && (
              <button type="button" className="sair" onClick={() => sair((msg) => confirmar(msg, { titulo: 'Sair', ok: 'Sair mesmo assim', perigo: true }))} aria-label="Sair" title="Sair">
                <Icon name="logout" size={15} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <main className="main">
        <ErroTela chave={rota.join('/')}>
          <Suspense fallback={<div className="carregando-tela" aria-busy="true" />}>{pagina}</Suspense>
        </ErroTela>
      </main>
      <Avisos />
    </div>
  );
}

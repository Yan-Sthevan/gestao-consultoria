import { useEffect, useState } from 'react';
import { useRota } from './lib/router';
import { useDB } from './lib/store';
import { agenda, atrasadas } from './lib/schedule';
import { addDays, hoje } from './lib/dates';
import { iniciais } from './lib/format';
import { Icon } from './components/Icon';
import Painel from './pages/Painel';
import Clientes from './pages/Clientes';
import ClienteDetalhe from './pages/ClienteDetalhe';
import Consultorias from './pages/Consultorias';
import ConsultoriaDetalhe from './pages/ConsultoriaDetalhe';
import Orcamentos from './pages/Orcamentos';
import OrcamentoEditor from './pages/OrcamentoEditor';
import OrcamentoImprimir from './pages/OrcamentoImprimir';
import Financeiro from './pages/Financeiro';
import Configuracoes from './pages/Configuracoes';

export default function App() {
  const rota = useRota();
  const db = useDB();
  const [menu, setMenu] = useState(false);
  const [sec, id, acao] = rota;

  useEffect(() => {
    setMenu(false);
    window.scrollTo(0, 0);
  }, [rota.join('/')]);

  // Documento de impressão ocupa a tela toda, sem menu
  if (sec === 'orcamentos' && id && acao === 'imprimir') return <OrcamentoImprimir id={id} />;

  const pendentes = agenda(db, addDays(hoje(), -30), addDays(hoje(), -1)).filter((e) => e.situacao === 'pendente').length;
  const enviados = db.orcamentos.filter((o) => o.status === 'enviado').length;
  const emAtraso = atrasadas(db).length;

  type Item = { k: string; label: string; icon: string; n?: number; alert?: boolean };
  const grupos: { nome: string; itens: Item[] }[] = [
    {
      nome: 'Acompanhar',
      itens: [
        { k: '', label: 'Painel', icon: 'painel' },
        { k: 'consultorias', label: 'Consultorias', icon: 'consultorias', n: pendentes, alert: true },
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
                <a key={it.k} href={`#/${it.k}`} className={`nav-item ${(sec ?? '') === it.k ? 'on' : ''}`} aria-current={(sec ?? '') === it.k ? 'page' : undefined}>
                  <Icon name={it.icon} size={16} />
                  <span>{it.label}</span>
                  {!!it.n && <span className={`nav-count ${it.alert ? 'alert' : ''}`}>{it.n}</span>}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="avatar">{iniciais(db.config.nome)}</span>
          <span className="who">
            {db.config.nome}
            <small>{db.config.assinatura}</small>
          </span>
        </div>
      </aside>
      <main className="main">{pagina}</main>
    </div>
  );
}

import type { DB, Orcamento } from '../lib/types';
import { addDays, fmtExtenso } from '../lib/dates';
import { fmtBRL, linhas } from '../lib/format';
import { ETAPAS, FREQUENCIA_LABEL, MODALIDADE_LABEL, categoria } from '../lib/catalog';
import { valorFinal, valorTotal } from '../lib/actions';
import { encontrosNoContrato } from '../lib/horas';

const n2 = (n: number) => String(n).padStart(2, '0');

/** Proposta em A4, no padrão visual de yan.pro.br. */
export function OrcamentoDoc({ o, db }: { o: Orcamento; db: DB }) {
  const cfg = db.config;
  const encontros = encontrosNoContrato(o.frequencia, o.duracaoMeses);
  const cli = db.clientes.find((c) => c.id === o.clienteId);
  const objetivos = linhas(o.objetivos);
  const condicoes = linhas(o.condicoes);
  const frentes = o.frentes.filter((f) => f.itens.length);
  const final = valorFinal(o);
  let sec = 0;
  const num = () => n2(++sec);

  return (
    <article className="doc-page">
      <header className="doc-cover">
        <div className="doc-cover-top">
          <span className="doc-yb">YB</span>
          <span className="doc-tag">Proposta nº {o.numero}</span>
        </div>
        <h1 className="doc-title">
          {o.titulo || 'Proposta de consultoria'}
          {cli && <em>para <span className="doc-title-cliente">{cli.nome}</span></em>}
        </h1>
        <svg className="doc-curve" width="230" height="10" viewBox="0 0 300 12" aria-hidden="true">
          <path d="M4 8 C 80 2, 160 2, 296 6" fill="none" stroke="#B5643C" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <div className="doc-cover-meta">
          <div>
            <span>Preparada para</span>
            <b>{o.contatoNome || cli?.nome || '—'}</b>
          </div>
          <div>
            <span>Data</span>
            <b>{fmtExtenso(o.data)}</b>
          </div>
          <div>
            <span>Válida até</span>
            <b>{fmtExtenso(addDays(o.data, o.validadeDias))}</b>
          </div>
        </div>
      </header>

      <div className="doc-body">
        {(o.contexto.trim() || objetivos.length > 0) && (
          <section className="doc-sec">
            <span className="doc-sec-n">{num()}</span>
            <div>
              <h2>
                O momento da <em>empresa</em>
              </h2>
              {o.contexto
                .split(/\n\s*\n/)
                .filter((p) => p.trim())
                .map((p, i) => (
                  <p key={i} style={{ marginTop: i ? '2.5mm' : 0 }}>{p}</p>
                ))}
              {objetivos.length > 0 && (
                <>
                  <p style={{ marginTop: '4mm', color: '#0B0B0B', fontWeight: 500 }}>Onde queremos chegar</p>
                  <ul className="doc-list">
                    {objetivos.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}

        {frentes.length > 0 && (
          <section className="doc-sec">
            <span className="doc-sec-n">{num()}</span>
            <div>
              <h2>
                O que vamos <em>fazer</em>
              </h2>
              {frentes.map((f, i) => (
                <div className="doc-frente" key={f.frente}>
                  <h3>
                    <span>{n2(i + 1)}</span>
                    {categoria(cfg, f.frente).nome}
                  </h3>
                  {categoria(cfg, f.frente).resumo && <p>{categoria(cfg, f.frente).resumo}</p>}
                  <ul className="doc-list">
                    {f.itens.map((x, j) => (
                      <li key={j}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {o.mostrarEtapas && (
          <section className="doc-sec">
            <span className="doc-sec-n">{num()}</span>
            <div>
              <h2>
                Como <em>funciona</em>
              </h2>
              <div className="doc-etapas">
                {ETAPAS.map((e, i) => (
                  <div key={e.nome}>
                    <i>{i + 1}</i>
                    <b>{e.nome}</b>
                    <p>{e.texto}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="doc-sec">
          <span className="doc-sec-n">{num()}</span>
          <div>
            <h2>Formato</h2>
            <div className="doc-formato">
              <div>
                <span>Frequência</span>
                <b>{FREQUENCIA_LABEL[o.frequencia]}</b>
              </div>
              <div>
                <span>Encontros</span>
                <b>{o.frequencia === 'duas' && (o.encontrosHoras2 ?? o.encontrosHoras) !== o.encontrosHoras ? `${o.encontrosHoras}h + ${o.encontrosHoras2}h por semana` : `${o.encontrosHoras}h cada`}</b>
              </div>
              <div>
                <span>Modalidade</span>
                <b>{MODALIDADE_LABEL[o.modalidade]}</b>
              </div>
              <div>
                <span>Duração</span>
                <b>{o.duracaoMeses} {o.duracaoMeses === 1 ? 'mês' : 'meses'}</b>
                <small className="doc-sub">{encontros} encontros</small>
              </div>
            </div>
            <p className="doc-nota">
              <b>
                {o.duracaoMeses} {o.duracaoMeses === 1 ? 'mês' : 'meses'}, com {encontros} encontros.
              </b>{' '}
              O prazo em meses é uma referência: férias, feriados e remarcações podem mudar a data do último encontro, mas o total de encontros
              contratados se mantém.
            </p>
            {o.mostrarNotaFormato !== false && cfg.notaFormato?.trim() && <NotaFormato texto={cfg.notaFormato.trim()} />}
          </div>
        </section>

        <section className="doc-sec">
          <span className="doc-sec-n">{num()}</span>
          <div>
            <h2>Investimento</h2>
            <div className="doc-invest">
              {o.desconto > 0 && <span className="doc-invest-old">{fmtBRL(o.valor)}</span>}
              <span className="doc-invest-v">{fmtBRL(final)}</span>
              <span className="doc-invest-u">{o.tipoInvestimento === 'mensal' ? 'por mês' : 'valor do projeto'}</span>
            </div>
            <div className="doc-invest-det">
              {o.tipoInvestimento === 'mensal' && o.duracaoMeses > 1 && <span>Total em {o.duracaoMeses} meses: {fmtBRL(valorTotal(o))}</span>}
              {o.desconto > 0 && <span>Desconto de {o.desconto}% aplicado</span>}
            </div>
            {o.pagamento.trim() && <p style={{ marginTop: '3mm' }}>{o.pagamento}</p>}
          </div>
        </section>

        {condicoes.length > 0 && (
          <section className="doc-sec doc-keep">
            <span className="doc-sec-n">{num()}</span>
            <div>
              <h2>Condições</h2>
              <ul className="doc-list doc-small">
                {condicoes.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
              <div className="doc-sign">
                <div>{cfg.nome}{cfg.cnpj ? ` · CNPJ ${cfg.cnpj}` : ''}</div>
                <div>{cli?.razaoSocial || cli?.nome || 'Contratante'}</div>
              </div>
            </div>
          </section>
        )}
      </div>

      <footer className="doc-end">
        <h2>
          Vamos <em>começar?</em>
        </h2>
        <div className="doc-end-contact">
          <b>{cfg.nome}</b>
          {[cfg.email, cfg.whatsapp].filter(Boolean).join(' · ')}
          <br />
          {[cfg.cidade, cfg.site].filter(Boolean).join(' · ')}
        </div>
      </footer>
    </article>
  );
}

/** Nota abaixo do Formato; a primeira frase sai em destaque. */
function NotaFormato({ texto }: { texto: string }) {
  const m = texto.match(/^(.+?[.!?])\s+([\s\S]+)$/);
  return (
    <p className="doc-nota">
      {m ? (
        <>
          <b>{m[1]}</b> {m[2]}
        </>
      ) : (
        texto
      )}
    </p>
  );
}

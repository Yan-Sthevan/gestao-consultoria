import { useEffect, useRef, useState } from 'react';
import { useRota, ir } from '../lib/router';
import { cadernoIndisponivel, tentarDeNovo, useDB, useMeta } from '../lib/store';
import { Carregando, Login, NovaSenha } from '../pages/Acesso';
import { Avisos, avisar, confirmar } from '../components/Avisos';
import { Icon } from '../components/Icon';
import { NOME_TEMA, proximoTema, setTema, useTema } from '../lib/tema';
import { contarPalavras, textoDe } from '../lib/html';
import { Editor } from './Editor';
import { apagarCaderno, apagarFolha, cadernosEmOrdem, folhasDe, novaFolha, novoCaderno, renomearCaderno, salvarFolha } from './acoes';
import type { Caderno as TCaderno, Folha } from '../lib/types';

/* gestao.yan.pro.br/caderno
   Menu com os cadernos; o caderno aberto mostra as folhas; a folha abre no editor.
   Endereço: /caderno/#/<caderno>/<folha>. A última folha aberta volta ao abrir de novo. */

const CHAVE_ULTIMA = 'yb-caderno:ultima';

const quando = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(+d)) return '';
  const hoje = new Date();
  if (d.toDateString() === hoje.toDateString()) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === hoje.getFullYear() ? undefined : 'numeric' }).replace('.', '');
};

export default function CadernoApp() {
  const meta = useMeta();
  const db = useDB();

  if (meta.sessao === 'verificando') return <Carregando texto="" />;
  if (meta.sessao === 'fora') return <Login />;
  if (meta.sessao === 'recuperacao') return <NovaSenha />;
  if (meta.sinc === 'carregando' && !db.cadernos.length && !db.config.nome) return <Carregando texto="Abrindo o caderno…" />;
  if (meta.sinc === 'erro' && !db.config.nome) return <Carregando texto="Não foi possível falar com o servidor. Verifique a internet." />;
  return (
    <>
      <Tela />
      <Avisos />
    </>
  );
}

function Tela() {
  const db = useDB();
  const meta = useMeta();
  const tema = useTema();
  const [cId, fId] = useRota();
  const cadernos = cadernosEmOrdem(db);
  const caderno = cadernos.find((c) => c.id === cId);
  const folhas = caderno ? folhasDe(db, caderno.id) : [];
  const folha = folhas.find((f) => f.id === fId);
  const [renomeando, setRenomeando] = useState<string | null>(null);
  const campo = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLInputElement>(null);

  // Ao abrir a página sem endereço, retoma a última folha aberta (uma vez só:
  // depois, "Cadernos" mostra a lista de cadernos normalmente)
  const retomar = useRef(!cId);
  useEffect(() => {
    if (!retomar.current) return;
    if (cId) return void (retomar.current = false);
    if (!db.cadernos.length) return; // ainda carregando
    retomar.current = false;
    let ultima: { c?: string; f?: string } = {};
    try {
      ultima = JSON.parse(localStorage.getItem(CHAVE_ULTIMA) || '{}');
    } catch {
      /* nada salvo */
    }
    if (ultima.c && db.cadernos.some((c) => c.id === ultima.c)) ir(ultima.f && db.folhas.some((f) => f.id === ultima.f) ? `${ultima.c}/${ultima.f}` : ultima.c);
  }, [cId, db.cadernos.length]);

  useEffect(() => {
    if (caderno) localStorage.setItem(CHAVE_ULTIMA, JSON.stringify({ c: caderno.id, f: folha?.id }));
    document.title = folha ? `${folha.titulo || 'Sem título'} · Caderno` : caderno ? `${caderno.nome} · Caderno` : 'Caderno · YB';
  }, [caderno?.id, folha?.id, folha?.titulo, caderno?.nome]);

  const criarCaderno = () => {
    if (cadernoIndisponivel()) return avisar('O caderno ainda não está ativo no servidor.');
    const id = novoCaderno();
    ir(id); // o nome se digita no título da página do caderno, que já abre com o cursor nele
  };
  const criarFolha = (cadernoId: string) => {
    const id = novaFolha(cadernoId);
    ir(`${cadernoId}/${id}`);
  };
  const excluirCaderno = async (c: TCaderno) => {
    const n = folhasDe(db, c.id).length;
    if (n && !(await confirmar(`“${c.nome}” e ${n === 1 ? 'a folha dele' : `as ${n} folhas dele`} serão apagados.`, { titulo: 'Apagar caderno?', ok: 'Apagar', perigo: true }))) return;
    const desfazer = apagarCaderno(c.id);
    ir('');
    avisar(`Caderno “${c.nome}” apagado.`, desfazer);
  };
  const excluirFolha = (f: Folha) => {
    const desfazer = apagarFolha(f.id);
    ir(f.cadernoId);
    avisar(`Folha “${f.titulo || 'Sem título'}” apagada.`, desfazer);
  };

  const status =
    meta.sinc === 'local'
      ? 'Salvo neste navegador'
      : meta.sinc === 'salvando' || meta.sinc === 'carregando'
        ? 'Salvando…'
        : meta.sinc === 'pendente'
          ? 'Sem internet · salvo neste aparelho'
          : meta.sinc === 'erro'
            ? 'Não sincronizou'
            : 'Salvo na nuvem';

  return (
    <div className={`cad ${folha || caderno ? 'aberto' : ''}`}>
      <aside className="cad-menu">
        <div className="cad-topo">
          <a className="cad-marca" href="../" title="Voltar para a gestão">
            <span className="brand-mark">YB</span>
            <span>
              Caderno
              <small>Voltar para a gestão</small>
            </span>
          </a>
          <button type="button" className="cad-icone" onClick={() => setTema(proximoTema(tema))} title={`${NOME_TEMA[tema]} · clique para trocar`} aria-label={`${NOME_TEMA[tema]}. Trocar`}>
            <Icon name={tema === 'claro' ? 'sun' : tema === 'escuro' ? 'moon' : 'monitor'} size={15} />
          </button>
        </div>

        <nav className="cad-lista" aria-label="Cadernos">
          {cadernos.map((c) => {
            const aberto = c.id === caderno?.id;
            const fs = aberto ? folhas : [];
            return (
              <div key={c.id} className={`cad-caderno ${aberto ? 'on' : ''}`}>
                {renomeando === c.id ? (
                  <input
                    className="cad-renomear"
                    defaultValue={c.nome === 'Novo caderno' ? '' : c.nome}
                    placeholder="Nome do caderno"
                    autoFocus
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => {
                      renomearCaderno(c.id, e.target.value || c.nome);
                      setRenomeando(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setRenomeando(null);
                    }}
                  />
                ) : (
                  <div className="cad-caderno-linha">
                    <a href={`#/${c.id}`} className="cad-caderno-nome" onDoubleClick={() => setRenomeando(c.id)} aria-current={aberto && !folha ? 'page' : undefined}>
                      <Icon name={aberto ? 'down' : 'right'} size={14} />
                      <span>{c.nome}</span>
                      <small>{db.folhas.filter((f) => f.cadernoId === c.id).length || ''}</small>
                    </a>
                    {aberto && (
                      <span className="cad-acoes">
                        <button type="button" className="cad-icone" title="Renomear" aria-label="Renomear caderno" onClick={() => setRenomeando(c.id)}>
                          <Icon name="edit" size={14} />
                        </button>
                        <button type="button" className="cad-icone" title="Apagar caderno" aria-label="Apagar caderno" onClick={() => excluirCaderno(c)}>
                          <Icon name="trash" size={14} />
                        </button>
                      </span>
                    )}
                  </div>
                )}
                {aberto && (
                  <div className="cad-folhas">
                    {fs.map((f) => (
                      <a key={f.id} href={`#/${c.id}/${f.id}`} className={`cad-folha ${f.id === folha?.id ? 'on' : ''}`} aria-current={f.id === folha?.id ? 'page' : undefined}>
                        <span>{f.titulo || <i>Sem título</i>}</span>
                        <small>{quando(f.atualizadoEm)}</small>
                      </a>
                    ))}
                    <button type="button" className="cad-nova-folha" onClick={() => criarFolha(c.id)}>
                      <Icon name="plus" size={14} /> Nova folha
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <button type="button" className="cad-novo" onClick={criarCaderno}>
            <Icon name="plus" size={15} /> Novo caderno
          </button>
        </nav>

        <div className="cad-pe">
          <p className={`sinc ${meta.sinc}`} role="status" title={meta.erro || undefined}>
            <i />
            {meta.sinc === 'erro' ? <>Não sincronizou · <button type="button" onClick={tentarDeNovo}>tentar de novo</button></> : status}
          </p>
          <a href="noticias/" className="cad-kindle">Notícias</a>
          <a href="kindle/" className="cad-kindle">Versão leve (Kindle)</a>
        </div>
      </aside>

      <main className="cad-main">
        {cadernoIndisponivel() && (
          <p className="cad-alerta">O banco ainda não tem as tabelas do caderno. Aplique a migração <code>20261217000000_caderno.sql</code> no Supabase.</p>
        )}
        {folha && caderno ? (
          <FolhaAberta key={folha.id} folha={folha} caderno={caderno} campo={campo} tituloRef={tituloRef} onApagar={() => excluirFolha(folha)} status={status} />
        ) : caderno ? (
          <div className="cad-indice">
            <a className="cad-voltar" href="#/">
              <Icon name="back" size={15} /> Cadernos
            </a>
            <input
              key={caderno.id}
              className="cad-nome"
              defaultValue={caderno.nome === 'Novo caderno' ? '' : caderno.nome}
              placeholder="Nome do caderno"
              aria-label="Nome do caderno"
              autoFocus={caderno.nome === 'Novo caderno'}
              onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== caderno.nome && renomearCaderno(caderno.id, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') {
                  (e.target as HTMLInputElement).value = caderno.nome === 'Novo caderno' ? '' : caderno.nome;
                  (e.target as HTMLInputElement).blur();
                }
              }}
            />
            <p className="muted">{folhas.length ? `${folhas.length} ${folhas.length === 1 ? 'folha' : 'folhas'}` : 'Nenhuma folha ainda.'}</p>
            <div className="cad-cartoes">
              {folhas.map((f) => (
                <a key={f.id} className="cad-cartao" href={`#/${caderno.id}/${f.id}`}>
                  <b>{f.titulo || 'Sem título'}</b>
                  <span>{textoDe(f.html).slice(0, 160) || '—'}</span>
                  <small>{quando(f.atualizadoEm)}</small>
                </a>
              ))}
              <button type="button" className="cad-cartao novo" onClick={() => criarFolha(caderno.id)}>
                <Icon name="plus" size={18} /> Nova folha
              </button>
            </div>
          </div>
        ) : (
          <div className="cad-indice cad-vazio">
            <h1>
              Seus <em>cadernos</em>
            </h1>
            <p className="muted">{cadernos.length ? 'Escolha um caderno no menu.' : 'Crie um caderno para começar. Cada caderno guarda quantas folhas você quiser.'}</p>
            <div className="cad-cartoes">
              {cadernos.map((c) => (
                <a key={c.id} className="cad-cartao" href={`#/${c.id}`}>
                  <b>{c.nome}</b>
                  <small>{((n) => `${n} ${n === 1 ? 'folha' : 'folhas'}`)(db.folhas.filter((f) => f.cadernoId === c.id).length)}</small>
                </a>
              ))}
              <button type="button" className="cad-cartao novo" onClick={criarCaderno}>
                <Icon name="plus" size={18} /> Novo caderno
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function FolhaAberta({ folha, caderno, campo, tituloRef, onApagar, status }: { folha: Folha; caderno: TCaderno; campo: React.RefObject<HTMLDivElement | null>; tituloRef: React.RefObject<HTMLInputElement | null>; onApagar: () => void; status: string }) {
  const [titulo, setTitulo] = useState(folha.titulo);
  const editandoTitulo = useRef(false);
  // título mudou em outro aparelho
  useEffect(() => {
    if (!editandoTitulo.current) setTitulo(folha.titulo);
  }, [folha.titulo]);

  return (
    <div className="cad-folha-aberta">
      <div className="cad-cabeca">
        <a className="cad-voltar" href={`#/${caderno.id}`}>
          <Icon name="back" size={15} /> {caderno.nome}
        </a>
        <span className="cad-cabeca-acoes">
          <button type="button" className="cad-icone" title="Imprimir ou salvar em PDF" aria-label="Imprimir" onClick={() => window.print()}>
            <Icon name="print" size={16} />
          </button>
          <button type="button" className="cad-icone" title="Apagar folha" aria-label="Apagar folha" onClick={onApagar}>
            <Icon name="trash" size={16} />
          </button>
        </span>
      </div>
      <article className="cad-papel">
        <input
          ref={tituloRef}
          className="cad-titulo"
          value={titulo}
          autoFocus={!folha.titulo && !folha.html}
          placeholder="Título"
          aria-label="Título da folha"
          onFocus={() => (editandoTitulo.current = true)}
          onChange={(e) => {
            setTitulo(e.target.value);
            salvarFolha(folha.id, { titulo: e.target.value });
          }}
          onBlur={() => (editandoTitulo.current = false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
              e.preventDefault();
              campo.current?.focus();
            }
          }}
        />
        <Editor folhaId={folha.id} html={folha.html} campo={campo} onChange={(id, html) => salvarFolha(id, { html })} />
      </article>
      <p className="cad-rodape">
        {contarPalavras(folha.html)} palavras · {status}
      </p>
    </div>
  );
}

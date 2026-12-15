import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getDB } from '../lib/store';
import { hoje } from '../lib/dates';

/** Exporta tudo o que está neste aparelho num arquivo JSON (o mesmo formato do backup de Configurações). */
export function baixarBackup() {
  const blob = new Blob([JSON.stringify(getDB(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `yb-gestao-backup-${hoje()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Se uma tela quebrar, mostra o aviso no lugar dela (o menu continua) em vez de deixar tudo em branco.
 *  `chave` muda ao trocar de tela: o erro some ao navegar. */
export class ErroTela extends Component<{ children: ReactNode; chave?: string; telaCheia?: boolean }, { erro: Error | null; chave?: string }> {
  state: { erro: Error | null; chave?: string } = { erro: null, chave: this.props.chave };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  static getDerivedStateFromProps(props: { chave?: string }, state: { erro: Error | null; chave?: string }) {
    return props.chave !== state.chave ? { erro: null, chave: props.chave } : null;
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error('Erro na tela:', erro, info.componentStack);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className={`erro-tela ${this.props.telaCheia ? 'cheia' : ''}`} role="alert">
        <div className="erro-box">
          <h1>Algo deu <em>errado</em></h1>
          <p>Esta tela encontrou um problema e não pôde ser mostrada. Seus dados continuam salvos. Recarregue a página; se acontecer de novo, exporte um backup por segurança.</p>
          <pre>{this.state.erro.message}</pre>
          <div className="erro-acoes">
            <button type="button" className="erro-btn primario" onClick={() => window.location.reload()}>Recarregar</button>
            <button type="button" className="erro-btn" onClick={baixarBackup}>Exportar backup</button>
            {!this.props.telaCheia && (
              <a className="erro-btn" href="#/" onClick={() => this.setState({ erro: null })}>Ir para o Painel</a>
            )}
          </div>
        </div>
      </div>
    );
  }
}

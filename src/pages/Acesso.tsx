import { useState, type FormEvent } from 'react';
import { supabase, voltarPara } from '../lib/supabase';
import { comecar, sessaoRecuperada, temDadosNoNavegador, useMeta } from '../lib/store';

function Tela({ children, titulo, italico }: { children: React.ReactNode; titulo: string; italico?: string }) {
  return (
    <div className="acesso">
      <div className="acesso-box">
        <span className="acesso-yb">YB</span>
        <h1>
          {titulo} {italico && <em>{italico}</em>}
        </h1>
        <svg width="160" height="8" viewBox="0 0 300 12" aria-hidden="true" style={{ display: 'block', margin: '14px 0 26px' }}>
          <path d="M4 8 C 80 2, 160 2, 296 6" fill="none" stroke="#B5643C" strokeWidth="3" strokeLinecap="round" />
        </svg>
        {children}
      </div>
      <p className="acesso-pe">Yan Begnini · Estratégia e Gestão</p>
    </div>
  );
}

export function Carregando({ texto = 'Carregando seus dados…' }: { texto?: string }) {
  return (
    <div className="acesso">
      <div className="acesso-box" style={{ textAlign: 'center' }}>
        <span className="acesso-yb pulsa">YB</span>
        <p className="acesso-msg" style={{ marginTop: 18 }}>{texto}</p>
      </div>
    </div>
  );
}

/** Entrar, criar acesso e pedir nova senha. */
export function Login() {
  const [modo, setModo] = useState<'entrar' | 'criar' | 'esqueci'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setOcupado(true);
    setMsg(null);
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      } else if (modo === 'criar') {
        const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: voltarPara() } });
        if (error) throw error;
        if (!data.session) setMsg({ tipo: 'ok', texto: 'Enviamos um e-mail de confirmação. Clique no link e depois entre com sua senha.' });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: voltarPara() });
        if (error) throw error;
        setMsg({ tipo: 'ok', texto: 'Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.' });
      }
    } catch (err) {
      const t = (err as Error).message ?? '';
      setMsg({
        tipo: 'erro',
        texto: /invalid login/i.test(t)
          ? 'E-mail ou senha incorretos.'
          : /not confirmed/i.test(t)
            ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
            : /already registered/i.test(t)
              ? 'Este e-mail já tem acesso. Use "Entrar".'
              : /signups not allowed|signup.*disabled/i.test(t)
                ? 'Novos cadastros estão desativados.'
                : /password/i.test(t)
                  ? 'A senha precisa ter pelo menos 6 caracteres.'
                  : t || 'Não foi possível concluir. Tente de novo.',
      });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Tela titulo={modo === 'criar' ? 'Criar' : modo === 'esqueci' ? 'Nova' : 'Bem-vindo'} italico={modo === 'criar' ? 'acesso' : modo === 'esqueci' ? 'senha' : 'de volta'}>
      <form className="acesso-form" onSubmit={enviar}>
        <label>
          <span>E-mail</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </label>
        {modo !== 'esqueci' && (
          <label>
            <span>Senha</span>
            <input type="password" autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} />
          </label>
        )}
        {msg && <p className={`acesso-msg ${msg.tipo}`}>{msg.texto}</p>}
        <button type="submit" className="acesso-btn" disabled={ocupado}>
          {ocupado ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : modo === 'criar' ? 'Criar acesso' : 'Enviar link'}
        </button>
      </form>
      <div className="acesso-links">
        {modo !== 'entrar' && <button type="button" onClick={() => { setModo('entrar'); setMsg(null); }}>Já tenho acesso</button>}
        {modo === 'entrar' && <button type="button" onClick={() => { setModo('esqueci'); setMsg(null); }}>Esqueci a senha</button>}
        {modo === 'entrar' && <button type="button" onClick={() => { setModo('criar'); setMsg(null); }}>Criar acesso</button>}
      </div>
    </Tela>
  );
}

/** Chegou pelo link de "esqueci a senha". */
export function NovaSenha() {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const { error } = await supabase!.auth.updateUser({ password: senha });
    if (error) setErro(error.message);
    else sessaoRecuperada();
  };
  return (
    <Tela titulo="Crie uma" italico="nova senha">
      <form className="acesso-form" onSubmit={salvar}>
        <label>
          <span>Nova senha</span>
          <input type="password" autoComplete="new-password" required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} autoFocus />
        </label>
        {erro && <p className="acesso-msg erro">{erro}</p>}
        <button type="submit" className="acesso-btn">Salvar e entrar</button>
      </form>
    </Tela>
  );
}

/** Banco vazio: escolher como começar. */
export function PrimeiroAcesso() {
  const { email } = useMeta();
  const doNavegador = temDadosNoNavegador();
  return (
    <Tela titulo="Tudo" italico="pronto">
      <p className="acesso-texto">
        Sua conta <b>{email}</b> está criada e os dados vão ficar salvos na nuvem, disponíveis no computador e no celular. Como você quer começar?
      </p>
      <div className="acesso-opcoes">
        {doNavegador && (
          <button type="button" className="acesso-btn" onClick={() => comecar('navegador')}>
            Trazer os dados deste navegador
          </button>
        )}
        <button type="button" className={doNavegador ? 'acesso-btn ghost' : 'acesso-btn'} onClick={() => comecar('zero')}>
          Começar do zero
        </button>
        <button type="button" className="acesso-btn ghost" onClick={() => comecar('exemplo')}>
          Ver com empresas de exemplo
        </button>
      </div>
      <p className="acesso-msg" style={{ marginTop: 14 }}>Os exemplos podem ser apagados depois em Configurações.</p>
    </Tela>
  );
}

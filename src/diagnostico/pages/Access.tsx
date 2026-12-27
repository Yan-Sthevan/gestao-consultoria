import { useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage } from '../lib/errors';
import { supabase } from '../lib/supabase';

const input = 'min-h-11 w-full rounded-xl border border-white/30 bg-white/5 px-3 text-base text-paper focus:border-accent';
const button = 'min-h-11 w-full rounded-xl bg-paper font-medium text-ink hover:bg-white disabled:opacity-60';

function Screen({ title, accent, children }: { title: string; accent: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ink px-5 py-12 text-paper scheme-dark">
      <div className="w-full max-w-sm">
        <span className="font-serif text-3xl">YB</span>
        <h1 className="mt-8 mb-8 font-serif text-5xl leading-none">
          {title} <em className="text-accent">{accent}</em>
        </h1>
        {children}
      </div>
    </main>
  );
}

const AccessError = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-[#f0a898]">
    {children}
  </p>
);

export function SignIn() {
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSent(false);
    const result = forgot
      ? // O link do e-mail abre o gestão, que já tem a tela de criar a nova senha.
        await supabase.auth.resetPasswordForEmail(email, { redirectTo: new URL('../', window.location.href.split('#')[0]).href })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setError(errorMessage(result.error));
    else if (forgot) setSent(true);
  };

  return (
    <Screen title={forgot ? 'Nova' : 'Bem-vindo'} accent={forgot ? 'senha' : 'de volta'}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="flex flex-col gap-1.5">
          E-mail
          <input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {!forgot && (
          <label className="flex flex-col gap-1.5">
            Senha
            <input className={input} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {error && <AccessError>{error}</AccessError>}
        {sent && <p role="status">Se o e-mail estiver cadastrado, você vai receber um link para criar uma nova senha.</p>}
        <button className={button} disabled={busy}>
          {busy ? 'Aguarde…' : forgot ? 'Enviar link' : 'Entrar'}
        </button>
      </form>
      <button
        type="button"
        className="mt-3 min-h-11 text-white/70 hover:text-white"
        onClick={() => {
          setForgot(!forgot);
          setError('');
          setSent(false);
        }}
      >
        {forgot ? 'Voltar para entrar' : 'Esqueci a senha'}
      </button>
    </Screen>
  );
}

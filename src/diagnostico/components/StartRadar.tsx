import { useState, type FormEvent } from 'react';
import { suggestName } from '../lib/companies';
import { errorMessage } from '../lib/errors';
import { startRadar } from '../lib/measurements';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ErrorText, field, primaryButton } from './ui';

/** Para o diagnóstico que ficou sem perguntas: criação interrompida ou feita antes desta versão. */
export function StartRadar() {
  const { diagnostic, reload } = useDiagnostic();
  const [name, setName] = useState(suggestName(diagnostic.data));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError('Dê um nome para o diagnóstico.');
    setBusy(true);
    setError('');
    try {
      await startRadar(diagnostic.id, name.trim(), diagnostic.data);
      reload();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4" onSubmit={submit}>
      <h2 className="font-serif text-2xl">Radar</h2>
      <label className="flex flex-col gap-1.5 font-medium">
        Nome do diagnóstico
        <input className={`${field} font-normal`} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <button className={primaryButton} disabled={busy}>
        {busy ? 'Criando…' : 'Começar o Radar'}
      </button>
    </form>
  );
}

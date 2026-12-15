import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getDB, substituir } from '../lib/store';
import type { DB } from '../lib/types';
import { avisar, Button, confirmar } from './ui';

interface Copia {
  id: number;
  criado_em: string;
  origem: 'semanal' | 'manual';
}

const quando = (s: string) =>
  new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Cópias guardadas no Supabase: uma automática por semana e as feitas na hora. */
export function BackupsNuvem() {
  if (!supabase) return null;
  return <Lista sb={supabase} />;
}

function Lista({ sb }: { sb: NonNullable<typeof supabase> }) {
  const [copias, setCopias] = useState<Copia[] | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const ler = async () => {
    const { data, error } = await sb.from('backups').select('id, criado_em, origem').order('criado_em', { ascending: false });
    if (error) {
      setIndisponivel(true);
      return;
    }
    setCopias(data as Copia[]);
  };
  useEffect(() => {
    ler();
  }, []);

  if (indisponivel) return null;

  const agora = async () => {
    setOcupado(true);
    const { error } = await sb.from('backups').insert({ origem: 'manual', dados: getDB() });
    setOcupado(false);
    if (error) return avisar(`Não foi possível guardar a cópia: ${error.message}`);
    avisar('Cópia guardada na nuvem.');
    ler();
  };

  const dados = async (id: number) => {
    const { data, error } = await sb.from('backups').select('dados').eq('id', id).single();
    if (error) throw error;
    return data.dados as DB;
  };

  const baixar = async (c: Copia) => {
    try {
      const d = await dados(c.id);
      const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `yb-gestao-backup-${c.criado_em.slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      avisar(`Não foi possível baixar: ${(e as Error).message}`);
    }
  };

  const restaurar = async (c: Copia) => {
    if (!(await confirmar(`Todos os dados atuais serão trocados pelos da cópia de ${quando(c.criado_em)}.`, { titulo: 'Restaurar esta cópia?', ok: 'Restaurar', perigo: true }))) return;
    try {
      const d = await dados(c.id);
      if (!Array.isArray(d.clientes) || !d.config) throw new Error('cópia incompleta');
      avisar(`Cópia de ${quando(c.criado_em)} restaurada.`, substituir(d));
    } catch (e) {
      avisar(`Não foi possível restaurar: ${(e as Error).message}`);
    }
  };

  return (
    <div className="copias">
      <div className="row-between">
        <span className="section-label" style={{ margin: 0 }}>Cópias na nuvem</span>
        <Button size="sm" icon="upload" onClick={agora} disabled={ocupado}>Guardar agora</Button>
      </div>
      <p className="field-hint">Uma cópia automática toda segunda-feira; ficam as 12 mais recentes.</p>
      {copias === null ? (
        <p className="field-hint">Carregando…</p>
      ) : copias.length === 0 ? (
        <p className="field-hint">Nenhuma cópia ainda.</p>
      ) : (
        <ul className="copias-lista">
          {copias.map((c) => (
            <li key={c.id}>
              <span>
                {quando(c.criado_em)}
                <small>{c.origem === 'semanal' ? 'Automática' : 'Feita por você'}</small>
              </span>
              <Button size="sm" variant="ghost" icon="download" aria-label="Baixar cópia" title="Baixar" onClick={() => baixar(c)} />
              <Button size="sm" variant="ghost" icon="repeat" onClick={() => restaurar(c)}>Restaurar</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

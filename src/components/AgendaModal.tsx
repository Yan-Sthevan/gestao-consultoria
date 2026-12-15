import { useEffect, useState } from 'react';
import { supabase, URL_SUPABASE } from '../lib/supabase';
import { Button, confirmar, Modal, btn } from './ui';
import { Icon } from './Icon';

/** Link secreto da agenda por assinatura (iCal), servido pela função agenda-ics. */
async function obterToken(novo = false): Promise<string> {
  const sb = supabase!;
  if (novo) {
    const { error } = await sb.from('agenda_token').delete().not('token', 'is', null);
    if (error) throw error;
  } else {
    const { data, error } = await sb.from('agenda_token').select('token').maybeSingle();
    if (error) throw error;
    if (data) return data.token;
  }
  const { data, error } = await sb.from('agenda_token').insert({}).select('token').single();
  if (error) throw error;
  return data.token;
}

export function AgendaModal({ onClose }: { onClose: () => void }) {
  const [token, setToken] = useState('');
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [trocando, setTrocando] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    obterToken()
      .then(setToken)
      .catch((e) => setErro((e as Error).message));
  }, []);

  const https = token ? `${URL_SUPABASE}/functions/v1/agenda-ics?t=${token}` : '';
  const webcal = https.replace(/^https:/, 'webcal:');
  const google = `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(https);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      (document.getElementById('link-agenda') as HTMLInputElement | null)?.select();
    }
  };

  const trocar = async () => {
    if (!(await confirmar('O link atual para de funcionar e você vai precisar assinar de novo em cada agenda.', { titulo: 'Gerar um link novo?', ok: 'Gerar link novo', perigo: true }))) return;
    setTrocando(true);
    try {
      setToken(await obterToken(true));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setTrocando(false);
    }
  };

  return (
    <Modal title="Assinar na sua agenda" onClose={onClose} footer={<Button variant="ghost" onClick={onClose}>Fechar</Button>}>
      {!supabase ? (
        <p className="muted">A agenda por assinatura precisa do login, porque o link lê os dados salvos na nuvem.</p>
      ) : (
        <>
          <p>
            Assine este link uma vez no Google Agenda, no Apple Calendário ou no Outlook. As consultorias aparecem como eventos que se repetem, com
            remarcações, cancelamentos e anotações, e <b>a agenda se atualiza sozinha</b> quando você muda algo aqui.
          </p>

          <div className="row">
            <input id="link-agenda" readOnly value={https || (erro ? '' : 'Gerando link…')} onFocus={(e) => e.target.select()} aria-label="Link da agenda" className="mono" style={{ fontSize: 12 }} />
            <Button icon={copiado ? 'check' : 'copy'} onClick={copiar} disabled={!token}>{copiado ? 'Copiado' : 'Copiar'}</Button>
          </div>
          {erro && <p className="field-hint" style={{ color: 'var(--red)' }}>Não foi possível gerar o link: {erro}</p>}

          <div className="row" style={{ flexWrap: 'wrap' }}>
            <a className={btn('primary', 'md', false, token ? '' : 'desligado')} href={google} target="_blank" rel="noopener noreferrer" aria-disabled={!token}>
              <Icon name="external" size={15} stroke={2} /> Adicionar no Google Agenda
            </a>
            <a className={btn('secondary', 'md', false, token ? '' : 'desligado')} href={webcal} aria-disabled={!token}>
              <Icon name="calendar" size={15} stroke={2} /> Abrir no Apple Calendário / Outlook
            </a>
          </div>

          <div className="stack" style={{ gap: 10 }}>
            <div>
              <p className="section-label" style={{ margin: '0 0 4px' }}>Google Agenda</p>
              <p className="muted">Use o botão acima ou, no computador: Outras agendas → + → Do URL → cole o link. O Google busca as mudanças algumas vezes por dia.</p>
            </div>
            <div>
              <p className="section-label" style={{ margin: '0 0 4px' }}>iPhone e Mac</p>
              <p className="muted">Toque no botão “Abrir no Apple Calendário”, ou em Ajustes → Calendário → Contas → Adicionar conta → Outra → Adicionar calendário assinado. Dá para escolher de quanto em quanto tempo atualizar.</p>
            </div>
            <div>
              <p className="section-label" style={{ margin: '0 0 4px' }}>Outlook</p>
              <p className="muted">Adicionar calendário → Assinar da Web → cole o link.</p>
            </div>
          </div>

          <p className="field-hint">
            O link é pessoal: quem tiver ele vê os seus encontros. Se ele vazar,{' '}
            <button type="button" className="link-btn" onClick={trocar} disabled={trocando || !token}>
              {trocando ? 'gerando…' : 'gere um link novo'}
            </button>{' '}
            e o antigo para de funcionar.
          </p>
        </>
      )}
    </Modal>
  );
}

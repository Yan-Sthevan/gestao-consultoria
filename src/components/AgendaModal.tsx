import { useDB } from '../lib/store';
import { agenda } from '../lib/schedule';
import { addMonths, hoje } from '../lib/dates';
import { baixarICS } from '../lib/ical';
import { Button, Modal } from './ui';

export function AgendaModal({ consultoriaId, onClose }: { consultoriaId?: string; onClose: () => void }) {
  const db = useDB();
  const lista = db.consultorias.filter((c) => (consultoriaId ? c.id === consultoriaId : c.status !== 'concluida'));
  const proximos = agenda(db, hoje(), addMonths(hoje(), 3), consultoriaId).filter((e) => e.situacao !== 'cancelado').length;

  return (
    <Modal
      title="Levar para a sua agenda"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Fechar</Button>
          <Button variant="primary" icon="download" onClick={() => baixarICS(db, consultoriaId)}>
            Baixar arquivo .ics
          </Button>
        </>
      }
    >
      <p>
        O arquivo segue o padrão iCal e funciona no Google Agenda, Apple Calendário e Outlook. Cada consultoria entra como um evento que se repete
        ({lista.length === 1 ? '1 consultoria' : `${lista.length} consultorias`}, {proximos} encontros nos próximos 3 meses), já com remarcações,
        cancelamentos e anotações.
      </p>
      <div className="stack" style={{ gap: 12 }}>
        <div>
          <p className="section-label" style={{ margin: '0 0 4px' }}>Google Agenda</p>
          <p className="muted">No computador: engrenagem → Configurações → Importar e exportar → escolha o arquivo. Dica: crie antes uma agenda “Consultorias” e importe nela.</p>
        </div>
        <div>
          <p className="section-label" style={{ margin: '0 0 4px' }}>iPhone e Mac</p>
          <p className="muted">Abra o arquivo (AirDrop, e-mail ou Arquivos) e toque em “Adicionar tudo”. No Mac: Calendário → Arquivo → Importar.</p>
        </div>
        <div>
          <p className="section-label" style={{ margin: '0 0 4px' }}>Outlook</p>
          <p className="muted">Arquivo → Abrir e exportar → Importar/Exportar. No Outlook web: Adicionar calendário → Carregar do arquivo.</p>
        </div>
      </div>
      <p className="field-hint">
        Importar faz uma cópia: o que mudar aqui depois não vai sozinho para a agenda. Para atualizar, apague a agenda “Consultorias” e importe o
        arquivo novo. A atualização automática, por assinatura, chega quando os dados estiverem no servidor.
      </p>
    </Modal>
  );
}

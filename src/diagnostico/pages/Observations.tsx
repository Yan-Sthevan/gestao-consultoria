import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { menuItem, MoreMenu } from '../components/MoreMenu';
import { SourceLinks } from '../components/SourceLinks';
import { ObservationForm } from '../components/ObservationForm';
import { ErrorText, field, LoadError, Loading, PageTitle, panel, secondaryButton } from '../components/ui';
import { formatDateTime } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { deleteObservation, listObservations, photoLinks, type Observation } from '../lib/observations';
import { findingsOf } from '../lib/findings';
import { AREA_IDS, AREAS, type Area } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Observations() {
  const { diagnostic } = useDiagnostic();
  const [items, setItems] = useState<Observation[] | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Area | ''>('');
  const [editing, setEditing] = useState('');
  // Trocar a chave limpa o formulário; a última área fica escolhida para o próximo registro.
  const [draft, setDraft] = useState<{ key: number; area?: Area }>({ key: 0 });

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await listObservations(diagnostic.id);
      setItems(list);
      setLinks(await photoLinks(list.flatMap((o) => o.foto_caminho ?? [])));
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [diagnostic.id]);
  useEffect(() => void load(), [load]);

  const used = AREA_IDS.filter((a) => items?.some((o) => o.area === a));
  const active = filter && used.includes(filter) ? filter : '';
  const shown = items?.filter((o) => !active || o.area === active) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Observações" />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ObservationForm
          key={draft.key}
          initialArea={draft.area}
          onSaved={(area) => {
            setDraft((d) => ({ key: d.key + 1, area }));
            setFilter('');
            void load();
          }}
        />
        <div className="flex min-w-0 flex-col gap-4">
        {!items && !error && <Loading />}
        {!items && error && <LoadError message={error} retry={load} />}
        {items && error && <ErrorText>A lista pode estar desatualizada. {error}</ErrorText>}
        {items?.length === 0 && <p className="py-8 text-center text-muted">Nenhuma observação ainda.</p>}
        {used.length > 1 && (
          <label className="flex items-center gap-3">
            <span className="shrink-0 font-medium">Mostrar</span>
            <select className={field} value={active} onChange={(e) => setFilter(e.target.value as Area | '')}>
              <option value="">Todas as áreas</option>
              {used.map((a) => (
                <option key={a} value={a}>
                  {AREAS[a]}
                </option>
              ))}
            </select>
          </label>
        )}
        {shown.length > 0 && (
          <ul className={`divide-y divide-line ${panel}`}>
            {shown.map((o) => {
              const url = o.foto_caminho ? links[o.foto_caminho] : undefined;
              return (
                <li key={o.id}>
                  {editing === o.id ? (
                    <ObservationForm
                      plain
                      observation={o}
                      photoUrl={url}
                      onCancel={() => setEditing('')}
                      onSaved={() => {
                        setEditing('');
                        void load();
                      }}
                    />
                  ) : (
                    <Card observation={o} url={url} onEdit={() => setEditing(o.id)} onDeleted={() => setItems((list) => list!.filter((x) => x.id !== o.id))} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </div>
    </div>
  );
}

function Card({ observation, url, onEdit, onDeleted }: { observation: Observation; url?: string; onEdit: () => void; onDeleted: () => void }) {
  const removal = useRef<HTMLDialogElement>(null);
  const { findings, reloadFindings } = useDiagnostic();
  const source = { type: 'observacao', id: observation.id } as const;
  const linked = findingsOf(findings, source).length;
  return (
    <article className="px-4 pt-2 pb-1.5">
      <div className="-mr-2 flex items-center justify-between gap-2">
        <p className="flex flex-wrap gap-x-3 text-sm text-muted">
          <span className="font-medium text-ink">{AREAS[observation.area]}</span>
          {formatDateTime(observation.criado_em)}
        </p>
        <MoreMenu>
          <button type="button" className={menuItem} onClick={onEdit}>
            Editar
          </button>
          <button type="button" className={`${menuItem} text-bad`} onClick={() => removal.current?.showModal()}>
            Excluir
          </button>
        </MoreMenu>
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere">{observation.texto}</p>
      {observation.foto_caminho && <Photo path={observation.foto_caminho} url={url} />}
      <div className="mt-1 flex flex-wrap gap-x-5">
        <SourceLinks source={source} reason={`Observação: ${observation.texto}`.slice(0, 1000)} canCreate />
      </div>
      <ConfirmDialog
        ref={removal}
        title="Excluir observação?"
        action="Excluir"
        busyLabel="Excluindo…"
        onConfirm={async () => {
          await deleteObservation(observation);
          onDeleted();
          if (linked) void reloadFindings();
        }}
      >
        {linked > 0 && <p className="font-medium">Ela também deixará de ser evidência {linked === 1 ? 'de 1 problema' : `de ${linked} problemas`}.</p>}
        <p>{observation.foto_caminho ? 'O texto e a foto serão apagados.' : 'O texto será apagado.'} Não é possível desfazer.</p>
      </ConfirmDialog>
    </article>
  );
}

function Photo({ path, url }: { path: string; url?: string }) {
  const viewer = useRef<HTMLDialogElement>(null);
  const [fresh, setFresh] = useState<string>();
  const [failed, setFailed] = useState(false);
  const src = fresh ?? url;

  // O link vale 10 minutos. Se venceu antes de a imagem carregar, pede outro uma vez.
  const renew = async () => {
    if (fresh) return setFailed(true);
    const link = await photoLinks([path]).then((l) => l[path], () => undefined);
    if (link) setFresh(link);
    else setFailed(true);
  };

  if (failed) return <p className="mt-3 text-muted">Foto indisponível. Atualize a página.</p>;
  if (!src) return <div className="mt-3 size-28 rounded-xl border border-line bg-bg" />;
  return (
    <>
      <button type="button" aria-label="Ampliar foto" className="mt-3 block" onClick={() => viewer.current?.showModal()}>
        <img src={src} alt="" loading="lazy" onError={renew} className="size-28 rounded-xl border border-line object-cover" />
      </button>
      <dialog ref={viewer} aria-label="Foto ampliada" className="m-auto max-w-[calc(100%-1rem)] rounded-2xl bg-white p-3 backdrop:bg-black/80">
        <img src={src} alt="Foto da observação" className="max-h-[80dvh] max-w-full rounded-xl" />
        <button type="button" className={`${secondaryButton} mt-3 w-full`} onClick={() => viewer.current?.close()}>
          Fechar
        </button>
      </dialog>
    </>
  );
}

import { Camera, Image } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { errorMessage } from '../lib/errors';
import { createObservation, removePhoto, updateObservation, uploadPhoto, type Observation } from '../lib/observations';
import { preparePhoto } from '../lib/photo';
import { AREA_IDS, AREAS, type Area } from '../lib/radar';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ErrorText, field, panel, primaryButton, secondaryButton } from './ui';

interface NewPhoto {
  id: string;
  blob: Blob;
  preview: string;
}

interface Props {
  /** Sem observação, o formulário cria uma nova. */
  observation?: Observation;
  /** Link da foto atual, na edição. */
  photoUrl?: string;
  initialArea?: Area;
  onSaved: (area: Area) => void;
  onCancel?: () => void;
  /** Sem moldura, para ficar dentro de uma lista. */
  plain?: boolean;
}

export function ObservationForm({ observation, photoUrl, initialArea, onSaved, onCancel, plain }: Props) {
  const { diagnostic } = useDiagnostic();
  // Fixo durante a vida do formulário: repetir o envio não duplica.
  const [id] = useState(() => observation?.id ?? crypto.randomUUID());
  const [text, setText] = useState(observation?.texto ?? '');
  const [area, setArea] = useState<Area | ''>(observation?.area ?? initialArea ?? '');
  const [photo, setPhoto] = useState<NewPhoto | null>(null);
  const [keepCurrent, setKeepCurrent] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const currentPath = observation?.foto_caminho ?? null;
  const showingCurrent = !photo && keepCurrent && currentPath;

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.preview)), [photo]);

  useUnsavedWarning(busy || !!photo || text !== (observation?.texto ?? ''));

  const choosePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!file) return;
    setPreparing(true);
    setError('');
    try {
      const blob = await preparePhoto(file);
      setPhoto({ id: crypto.randomUUID(), blob, preview: URL.createObjectURL(blob) });
    } catch {
      setError('Não foi possível abrir esta imagem. Tente outra foto.');
    }
    setPreparing(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || preparing || !area) return;
    const texto = text.trim();
    if (!texto) return setError('Escreva o que você observou.');
    setBusy(true);
    setError('');
    let uploaded: string | null = null;
    try {
      if (photo) uploaded = await uploadPhoto(diagnostic, photo);
      const foto_caminho = uploaded ?? (keepCurrent ? currentPath : null);
      // A foto antiga sai antes de gravar: se algo falhar, salvar de novo resolve.
      if (currentPath && foto_caminho !== currentPath) await removePhoto(currentPath);
      const fields = { area, texto, foto_caminho };
      await (observation ? updateObservation(id, fields) : createObservation(id, diagnostic.id, fields));
      onSaved(area);
    } catch (err) {
      setError(`Nada foi perdido: confira e salve de novo. ${errorMessage(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className={`flex flex-col gap-4 p-4 ${plain ? '' : panel}`} onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        O que você observou?
        <textarea className={`${field} py-2.5 font-normal`} rows={3} required maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        Área
        <select className={`${field} font-normal`} required value={area} onChange={(e) => setArea(e.target.value as Area)}>
          <option value="">Escolha a área</option>
          {AREA_IDS.map((a) => (
            <option key={a} value={a}>
              {AREAS[a]}
            </option>
          ))}
        </select>
      </label>

      {photo || showingCurrent ? (
        <div className="flex flex-wrap items-center gap-3">
          <img src={photo?.preview ?? photoUrl} alt="Foto da observação" className="size-24 rounded-xl border border-line object-cover" />
          <button
            type="button"
            className={secondaryButton}
            disabled={busy}
            onClick={() => {
              if (photo) setPhoto(null);
              else setKeepCurrent(false);
            }}
          >
            Remover foto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <PhotoButton label="Tirar foto" camera disabled={busy || preparing} onChange={choosePhoto} />
          <PhotoButton label="Galeria" disabled={busy || preparing} onChange={choosePhoto} />
        </div>
      )}
      {preparing && <p role="status">Preparando a foto…</p>}
      {error && <ErrorText>{error}</ErrorText>}

      <div className="flex flex-wrap gap-3">
        <button className={`${primaryButton} ${onCancel ? '' : 'w-full'}`} disabled={busy || preparing}>
          {busy ? 'Salvando…' : observation ? 'Salvar' : 'Registrar'}
        </button>
        {onCancel && (
          <button type="button" className={secondaryButton} disabled={busy} onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

/** Dois botões porque, em muitos celulares, um campo só abre a galeria sem oferecer a câmera. */
const PhotoButton = ({ label, camera, disabled, onChange }: { label: string; camera?: boolean; disabled: boolean; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) => (
  <label className={`${secondaryButton} cursor-pointer gap-2 px-3 has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`}>
    {camera ? <Camera size={18} aria-hidden="true" /> : <Image size={18} aria-hidden="true" />}
    {label}
    <input type="file" accept="image/*" capture={camera ? 'environment' : undefined} className="sr-only" disabled={disabled} onChange={onChange} />
  </label>
);

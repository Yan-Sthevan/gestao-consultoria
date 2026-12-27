import { dismissNotice, useNotices } from '../lib/notices';

export function Notices() {
  return useNotices().map((notice) => (
    <div key={notice} role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-bad-bg px-4 py-2 text-bad">
      {notice}
      <button type="button" className="min-h-11 shrink-0 underline" onClick={() => dismissNotice(notice)}>
        Fechar
      </button>
    </div>
  ));
}

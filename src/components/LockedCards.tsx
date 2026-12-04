import {useState} from 'react';
import {LockKeyhole} from 'lucide-react';
import {PrivateCard} from './PrivateCard';

export function LockedCards({ids, labels}: {ids: string[]; labels: Record<string,string>}) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!ids.length) return <p>Chưa có thẻ nào.</p>;
  return <>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {ids.map(id => <button type="button" key={id} onClick={() => setSelected(id)}
        className="ledger-card locked-card relative min-h-44 overflow-hidden rounded-3xl border border-black/10 bg-white text-left shadow-sm transition hover:border-slate-400 focus-visible:outline-2">
        <div aria-hidden="true" className="pointer-events-none select-none p-5 opacity-55 blur-[5px]">
          <div className="mb-3 h-10 w-10 rounded-xl bg-slate-300" />
          <div className="mb-2 h-4 w-24 rounded bg-slate-400" />
          <div className="mb-3 h-6 w-36 rounded bg-slate-500" />
          <div className="h-3 w-20 rounded bg-slate-300" />
        </div>
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/35">
          <span className="card-lock"><LockKeyhole size={18} /></span>
          <span className="max-w-[90%] truncate rounded-full bg-white/95 px-4 py-1.5 text-sm font-semibold shadow-sm">{labels[id] || 'Thẻ ' + id.slice(0,8).toUpperCase()}</span>
        </span>
      </button>)}
    </div>
    {selected && <PrivateCard key={selected} cardId={selected} label={labels[selected]} onClose={() => setSelected(null)} />}
  </>;
}

import React, {useEffect, useRef, useState} from 'react';
import type {LedgerResponse} from '../types';
import {PersonDetailModal} from './PersonDetailModal';
import {ViewerToken} from './PrivateQr';

export function PrivateCard({shareId, cardId, label, onClose}: {label?: string; shareId?: string; cardId?: string; onClose?: () => void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [token, setToken] = useState('');
  const [pin, setPin] = useState('');
  const [data, setData] = useState<LedgerResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const el = dialog.current;
    if (!data && el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, [Boolean(data)]);
  async function unlock(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res = await fetch('/api/card/unlock', {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({shareId, cardId, pin})});
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      setPin(''); setToken(result.token);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  function lock() {
    void fetch('/api/card/lock', {method: 'POST', headers: {Authorization: 'Bearer ' + token}}).catch(() => {});
    setToken(''); setData(null); setError('');
    onClose?.();
  }
  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const res = await fetch('/api/ledger', {headers: {Authorization: 'Bearer ' + token}, signal: controller.signal});
        if (controller.signal.aborted) return;
        if (res.status === 401 || res.status === 403) {
          setToken(''); setData(null); setError('Vui lòng mở lại thẻ bằng PIN hiện tại.'); return;
        }
        if (!res.ok) throw new Error();
        const result = await res.json() as LedgerResponse;
        if (controller.signal.aborted) return;
        setData(prev => JSON.stringify(prev) === JSON.stringify(result) ? prev : result);
        setError('');
      } catch {
        if (controller.signal.aborted) return;
        setData(null); setError('Mất kết nối. Đang thử lại…');
      }
      timer = setTimeout(refresh, 5000);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [token]);
  return <div className="px-4 py-6">
    {!data && <dialog ref={dialog} aria-label="Mở thẻ bằng PIN" onCancel={e => {
      e.preventDefault(); if (!busy) { if (onClose) lock(); else location.hash = ''; }
    }} className="m-auto w-[min(90vw,24rem)] rounded-3xl bg-white p-6 shadow-lg backdrop:bg-black/30">
    <section>
      <h1 className="text-xl font-bold">Link.Pay · {label || (cardId ? 'Thẻ ' + cardId.slice(0,8).toUpperCase() : 'Thẻ riêng')}</h1>
      {!token ? <form className="mt-4 space-y-4" onSubmit={unlock}>
        <label className="block">Nhập PIN do chủ sổ cung cấp
          <input autoFocus className="mt-2 w-full rounded-xl border p-3" type="password" inputMode="numeric"
            pattern="[0-9]{6,12}" required maxLength={12} value={pin} onChange={e => setPin(e.target.value)} />
        </label>
        <button disabled={busy} className="rounded-xl bg-slate-900 px-5 py-2 text-white">Mở thẻ</button>
      </form> : <button className="mt-4 underline" onClick={lock}>Khóa thẻ</button>}
      <p role="status" className="mt-3 text-sm">{error}</p>
      <button type="button" disabled={busy} className="mt-3 underline" onClick={() => {
        if (onClose) lock(); else { lock(); location.hash = ''; }
      }}>Quay lại</button>
    </section></dialog>}
    {data?.people[0] && <ViewerToken.Provider value={token}>
      <PersonDetailModal isOpen onClose={lock} person={data.people[0]} debts={data.debts}
        settings={data.settings} isAdmin={false} />
    </ViewerToken.Provider>}
  </div>;
}

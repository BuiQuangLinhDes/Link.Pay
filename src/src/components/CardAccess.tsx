import React, {useEffect, useState} from 'react';
import {getCardAccess, setCardPin, setPublicLabel} from '../utils/api';

export function CardAccess({id}: {id: string}) {
  const [label, setLabel] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [pin, setPin] = useState('');
  const [shareId, setShareId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    getCardAccess(id).then(data => { if (active) { setLabel(data.label || ''); setLoaded(true); setShareId(data.shareId); setReady(data.sharedReady); setCode(data.cardId.slice(0, 8).toUpperCase()); } })
      .catch(e => { if (active) setMessage(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [id]);
  const url = ready ? location.origin + location.pathname : '';
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await setCardPin(id, pin);
      setShareId(data.shareId);
      setReady(true);
      setPin('');
      setMessage('Đã lưu PIN. Hãy gửi mã nhận diện thẻ, liên kết chung và PIN cho người nhận.');
    } catch (e) { setMessage((e as Error).message); }
    finally { setBusy(false); }
  }
  return <details className="mb-4 rounded-2xl bg-slate-50 p-4 text-sm">
    <summary className="cursor-pointer font-semibold">Tên hiển thị và PIN</summary>
    <form className="mt-3 space-y-2" onSubmit={async e => {
      e.preventDefault();
      setBusy(true);
      try {
        const saved = await setPublicLabel(id, label);
        setLabel(saved.label);
        setMessage('Đã lưu tên thẻ công khai.');
      } catch (err) { setMessage((err as Error).message); }
      finally { setBusy(false); }
    }}>
      <label className="block">Tên thẻ công khai
        <input className="mt-1 block w-full rounded-lg border bg-white p-2" maxLength={50}
          value={label} disabled={busy || !loaded} placeholder={'Thẻ ' + code} onChange={e => setLabel(e.target.value)} />
      </label>
      <p>Ai mở trang chủ cũng thấy tên này. Để trống để dùng mã thẻ.</p>
      <button className="rounded-lg bg-slate-900 px-4 py-2 text-white" disabled={busy || !loaded}>Lưu tên thẻ</button>
    </form>
    {code && <p className="mt-3">Mã thẻ mặc định: <b>{code}</b></p>}
    <form onSubmit={save} className="mt-3 space-y-3">
      <label className="block">PIN của thẻ (6–12 chữ số)
        <input className="mt-1 block w-full rounded-lg border bg-white p-2" type="password"
          inputMode="numeric" pattern="[0-9]{6,12}" autoComplete="new-password" required maxLength={12}
          value={pin} onChange={e => setPin(e.target.value)} />
      </label>
      {shareId && <p>{ready ? 'Đổi PIN sẽ khóa phiên xem cũ. Địa chỉ chung vẫn giữ nguyên.' : 'Hãy lưu lại PIN để bật tính năng dùng chung đường link.'}</p>}
      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">Lưu PIN</button>
    </form>
    {url && <label className="mt-3 block">Liên kết chung
      <input className="my-1 block w-full rounded-lg border bg-white p-2" readOnly value={url} onFocus={e => e.target.select()} />
      <button type="button" className="underline" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setMessage('Đã sao chép liên kết.'); }
        catch { setMessage('Chọn và sao chép liên kết trong ô phía trên.'); }
      }}>Sao chép liên kết</button>
    </label>}
    <p role="status">{message}</p>
  </details>;
}

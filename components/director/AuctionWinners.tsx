'use client';

import { useEffect, useState } from 'react';
import { api } from './director-ui';

type Winner = {
  itemId: string; itemTitle: string; seasonTitle: string; studentId: string; studentName: string;
  className: string | null; amount: number; wonAt: string; totalWins: number;
};

export function AuctionWinners() {
  const [open, setOpen] = useState(false);
  const [winners, setWinners] = useState<Winner[] | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    api('/api/director/auction/winners', undefined, undefined, controller.signal)
      .then((json) => setWinners(json.winners))
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); });
    return () => controller.abort();
  }, [open, retry]);
  // uma linha por criança, com quantos lotes já ganhou
  const people = winners ? Array.from(new Map(winners.map((w) => [w.studentId, w])).values()) : [];
  return (
    <details className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4" data-testid="auction-winners" open={open} onToggle={(e) => { setWinners(null); setError(''); setOpen((e.currentTarget as HTMLDetailsElement).open); }}>
      <summary className="cursor-pointer text-sm font-bold text-amber-300">Ganhadores dos leilões</summary>
      {open && <div className="mt-3 space-y-4 text-xs">
        {error ? <div role="alert" className="text-rose-300">{error} <button className="underline" onClick={() => { setError(''); setRetry(retry + 1); }}>Tentar novamente</button></div>
          : !winners ? <p role="status" className="text-slate-400">Carregando ganhadores…</p>
          : winners.length === 0 ? <p className="text-slate-400">Nenhum lote foi arrematado ainda.</p>
          : <>
            <div>
              <h4 className="mb-2 font-semibold text-slate-200">Quem já ganhou ({people.length})</h4>
              <ul className="flex flex-wrap gap-2" data-testid="winners-people">
                {people.map((p) => <li key={p.studentId} className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-amber-200">
                  {p.studentName}{p.className ? ` · ${p.className}` : ''}{p.totalWins > 1 ? ` · ${p.totalWins} lotes` : ''}
                </li>)}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 font-semibold text-slate-200">Lote por lote • mais recentes primeiro</h4>
              <ol className="space-y-2" data-testid="winners-list">
                {winners.map((w) => <li key={w.itemId} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex flex-wrap justify-between gap-2">
                    <strong className="min-w-0 break-words text-slate-100">{w.itemTitle}</strong>
                    <span className="shrink-0 font-mono text-amber-400">{w.amount.toLocaleString('pt-BR')} fichas</span>
                  </div>
                  <p className="mt-1 text-slate-300">Ganhador: <strong>{w.studentName}</strong>{w.className ? ` (${w.className})` : ''}</p>
                  <p className="text-slate-500">{w.seasonTitle}{w.seasonTitle ? ' · ' : ''}<time dateTime={w.wonAt}>{new Date(w.wonAt).toLocaleDateString('pt-BR', { timeZone: 'America/Recife' })}</time></p>
                </li>)}
              </ol>
            </div>
          </>}
      </div>}
    </details>
  );
}

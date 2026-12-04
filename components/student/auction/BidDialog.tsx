'use client';

import React, { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/game';
import type { AuctionItem } from '@/components/auction/AuctionSection';
import { friendlyBidError, itemEmoji } from './copy';

/** Janela de lance. Só visual: o valor vive no AuctionSection e a regra continua lá. */
export function BidDialog({ item, amount, balance, error, success, onAmount, onConfirm, onClose }: {
  item: AuctionItem; amount: number; balance: number; error: string | null; success: string | null;
  onAmount: (n: number) => void; onConfirm: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const opensOn = (item.opensInSeconds ?? 0) > 0 && item.startsAt
    ? new Date(item.startsAt).toLocaleDateString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit' })
    : null;
  const quick: { label: string; value: number }[] = [
    { label: `Mínimo (${item.minNextBid})`, value: item.minNextBid },
    { label: '+100', value: item.currentBid + 100 },
    { label: '+250', value: item.currentBid + 250 },
  ];
  return (
    <dialog ref={ref} aria-label={`Dar lance: ${item.title}`} onCancel={onClose} data-testid="bid-dialog"
      className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-5 text-game-ink shadow-[0_0_18px_rgb(124_77_255/0.45)] backdrop:bg-black/70">
      <div className="mb-3 flex items-center gap-2">
        {item.imageUrl ? (
          // só a imagem do prêmio, sem caixa em volta
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt="" draggable={false} data-testid="bid-dialog-image" className="h-16 w-28 shrink-0 object-contain drop-shadow-[0_3px_4px_rgb(0_0_0/0.5)]" />
        ) : (
          <span aria-hidden="true" className="text-4xl">{itemEmoji(item.iconType)}</span>
        )}
        <h2 className="min-w-0 flex-1 rounded-full border-2 border-[#8d5cf0] bg-gradient-to-b from-[#5a35c8] to-[#3a2494] px-4 py-2 text-center font-[family-name:var(--font-game-title)] text-2xl leading-tight">{item.title}</h2>
      </div>
      <p className="mb-1 text-center text-xl font-extrabold text-[#ffd54a]">Lance atual {item.currentBid} fichas</p>
      <p className="mb-3 text-center text-sm text-game-ink-dim">Você tem {balance} fichas</p>
      {opensOn && <p role="status" data-testid="bid-upcoming" className="mb-3 rounded-game border-2 border-[#ffc83a] p-3 font-semibold">O leilão abre em {opensOn}. Você poderá confirmar o lance a partir daí.</p>}
      {success && <p role="status" className="mb-3 rounded-game border-2 border-game-success p-3 font-semibold">{success}</p>}
      {error && <p role="alert" className="mb-3 rounded-game border-2 border-game-danger p-3 font-semibold">{friendlyBidError(error)}</p>}
      {amount < item.minNextBid && !error && (
        <p role="status" data-testid="bid-min-hint" className="mb-3 rounded-game border-2 border-game-primary p-3 font-semibold">O mínimo agora é {item.minNextBid} fichas.</p>
      )}
      <label className="block font-semibold">Seu lance (fichas)
        <input type="number" inputMode="numeric" value={amount} min={item.minNextBid} onChange={(e) => onAmount(Number(e.target.value))}
          className="mt-1 min-h-14 w-full rounded-game border-2 border-game-line bg-game-bg px-4 text-2xl font-semibold text-game-ink" />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        {quick.map((q) => <Button key={q.label} variant="ghost" onClick={() => onAmount(q.value)}>{q.label}</Button>)}
      </div>
      <div className="mt-5 flex gap-3">
        <Button variant="ghost" onClick={onClose} className="flex-1">Cancelar</Button>
        <Button onClick={onConfirm} disabled={!!opensOn} className="flex-1" data-testid="bid-confirm">Confirmar lance</Button>
      </div>
    </dialog>
  );
}

import React from 'react';

export type AuctionView = 'lots' | 'my-bids' | 'statement';

/** Três abas grandes (Prêmios, Meus lances, Histórico), com contagem em texto. */
export function AuctionTabs({ value, onChange, items }: {
  value: AuctionView; onChange: (v: AuctionView) => void;
  items: { id: AuctionView; label: string; count?: number }[];
}) {
  return (
    <div role="tablist" aria-label="Leilão" className="grid grid-cols-3 gap-1.5">
      {items.map((t) => {
        const on = t.id === value;
        return (
          <button key={t.id} role="tab" aria-selected={on} type="button" onClick={() => onChange(t.id)}
            className="game-press relative focus-visible:outline-3 focus-visible:outline-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/jornada/j-aba-${on ? 'on' : 'off'}.webp`} alt="" draggable={false} className="w-full" />
            <span className={`absolute inset-0 grid place-items-center px-1 text-center text-sm font-bold leading-tight sm:text-lg ${on ? 'text-[#3a2300]' : 'text-white [text-shadow:0_2px_0_rgb(10_10_60/0.6)]'}`}>
              {t.label}{t.count ? ` (${t.count})` : ''}
            </span>
          </button>
        );
      })}
    </div>
  );
}

import React from 'react';
import { windowNoticeText } from './copy';

export type BidWindow = { open: boolean; opensAt: string; closesAt: string; timeZone: string };

/** Avisa se o leilão está aberto agora. Vem do servidor (mesma função que valida o lance). Ícone + texto. */
export function WindowNotice({ window: w }: { window: BidWindow | null }) {
  if (!w) return null;
  return (
    <p data-testid="auction-window" data-open={w.open ? 'true' : 'false'}
      className={`flex min-h-14 items-center gap-3 rounded-[1.25rem] border-2 bg-[#14125a]/80 px-4 py-2 text-lg font-bold leading-tight shadow-[0_0_12px_rgb(255_200_60/0.25)] ${w.open ? 'border-game-success' : 'border-[#ffc83a]'}`}>
      <span aria-hidden="true" className="text-3xl">{w.open ? '🟢' : '🌙'}</span>
      {windowNoticeText(w)}
    </p>
  );
}

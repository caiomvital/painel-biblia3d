import React from 'react';
import { describeWindow, windowNoticeText } from './copy';

export type BidWindow = { open: boolean; opensAt: string; closesAt: string; timeZone: string };

/** Avisa se o leilão está aberto agora. Vem do servidor (mesma função que valida o lance). Ícone + texto. */
export function WindowNotice({ window: w, opensOn }: { window: BidWindow | null; opensOn?: string }) {
  if (!w) return null;
  // Leilão que ainda não começou (prêmio "em breve"): "Abre 05/12/26. Lances das 8h até 18h."
  const text = opensOn ? `Abre ${opensOn}. ${describeWindow(w)}.` : windowNoticeText(w);
  const open = w.open && !opensOn;
  return (
    <p data-testid="auction-window" data-open={open ? 'true' : 'false'}
      className={`flex min-h-14 items-center gap-3 rounded-[1.25rem] border-2 bg-[#14125a]/80 px-4 py-2 text-lg font-bold leading-tight shadow-[0_0_12px_rgb(255_200_60/0.25)] ${open ? 'border-game-success' : 'border-[#ffc83a]'}`}>
      <span aria-hidden="true" className="text-3xl">{open ? '🟢' : '🌙'}</span>
      {text}
    </p>
  );
}

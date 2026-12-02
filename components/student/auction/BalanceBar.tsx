import React from 'react';
import { AnimatedNumber, CoinIcon } from '@/components/ui/game';
import { AUCTION_TEXT as T } from './copy';

/** Saldo sempre visível: "Disponíveis" grande; o resto em fichas menores. */
export function BalanceBar({ available, reserved, total }: { available: number; reserved: number; total: number }) {
  return (
    <div className="rounded-[1.5rem] border-2 border-[#4f7bff] bg-gradient-to-b from-[#1b2a78] to-[#141b5a] p-4 shadow-[0_0_14px_rgb(79_123_255/0.4)]" data-testid="auction-balance">
      <p className="text-lg text-game-ink">{T.available}</p>
      <p className="flex items-center gap-2 text-game-coin">
        <CoinIcon width="2rem" height="2rem" />
        <AnimatedNumber value={available} className="font-[family-name:var(--font-game-title)] text-4xl leading-none text-game-ink" />
        <span className="text-lg text-game-ink-dim">fichas</span>
      </p>
      <p className="mt-2 flex flex-wrap gap-x-6 border-t-2 border-[#3a56c8] pt-2 text-base text-game-ink-dim">
        <span>{T.inBids}: <strong className="text-game-ink">{reserved.toLocaleString('pt-BR')}</strong></span>
        <span>{T.total}: <strong className="text-game-ink">{total.toLocaleString('pt-BR')}</strong></span>
      </p>
    </div>
  );
}

'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useState } from 'react';
import { MASCOT_NAME } from '@/components/ui/game';
import { playSound } from '@/components/ui/game/sound-store';
import { AVATAR_UNLOCKS, avatarKey, isUnlocked } from '@/lib/unlocks';
import { AvatarFace } from './AvatarFace';
import { setAvatar, type AvatarKind } from './avatar';

export const AVATAR_LABEL: Record<AvatarKind, string> = {
  menina: '', menino: '', lofi: MASCOT_NAME, davi: 'Davi', 'davi-rei': 'Davi Rei', 'lofi-dourado': `${MASCOT_NAME} Dourado`,
};
const ORDER: AvatarKind[] = ['menina', 'menino', 'lofi', 'davi', 'davi-rei', 'lofi-dourado'];

/**
 * Escolha de avatar: 3 livres e 3 personagens bloqueados (um por nível, dois comprados com moedas).
 * Bloqueado aparece em silhueta com cadeado e diz como abrir. Comprar pede as moedas livres do aluno.
 */
export function AvatarPicker({ current, level, coins, owned, onChanged, onPick, canBuy = true, testPrefix = 'avatar' }: {
  current: AvatarKind | null; level: number; coins: number; owned: readonly string[]; onChanged?: () => void; onPick?: (kind: AvatarKind) => void; canBuy?: boolean; testPrefix?: string;
}) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const buy = async (kind: AvatarKind) => {
    setBusy(true); setMsg('');
    try {
      const res = await fetch('/api/kids/unlocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: avatarKey(kind) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível comprar.');
      playSound('tap'); setMsg(`${AVATAR_LABEL[kind]} é seu!`); onChanged?.();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Não foi possível comprar.'); }
    finally { setBusy(false); }
  };
  return (
    <div>
      <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-3 gap-2">
        {ORDER.filter((kind) => !AVATAR_UNLOCKS[kind]?.closed).map((kind) => {
          const rule = AVATAR_UNLOCKS[kind];
          const open = isUnlocked(rule, avatarKey(kind), level, owned);
          const selected = current === kind;
          const price = rule?.price;
          return (
            <div key={kind} className="flex flex-col items-center gap-1">
              <button type="button" role="radio" aria-checked={selected} aria-label={(AVATAR_LABEL[kind] || 'Avatar') + (open ? '' : ' (bloqueado)')} data-testid={`${testPrefix}-${kind}`}
                disabled={!open} onClick={() => { playSound('tap'); void setAvatar(kind); onPick?.(kind); }}
                className={`game-press relative grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border-2 p-2 ${selected ? 'border-[#ffd54a] bg-[#ffd54a]/15' : 'border-game-line bg-game-surface-2'} ${open ? '' : 'cursor-not-allowed'}`}>
                <span className={`block size-16 ${open ? '' : 'opacity-70 brightness-[0.15] contrast-125 saturate-0'}`}><AvatarFace kind={kind} /></span>
                {!open && <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-3xl drop-shadow">🔒</span>}
              </button>
              {AVATAR_LABEL[kind] && <span className="text-xs font-semibold leading-tight text-game-ink-dim">{AVATAR_LABEL[kind]}</span>}
              {!open && !rule?.closed && price !== undefined && canBuy && (
                <button type="button" disabled={busy || coins < price} onClick={() => void buy(kind)} data-testid={`avatar-buy-${kind}`}
                  className="game-press rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1 text-xs font-extrabold text-[#3b2200] shadow-[0_2px_0_#b36b00] disabled:cursor-not-allowed disabled:opacity-50">
                  {coins < price ? `Faltam ${price - coins}` : `Comprar · ${price}`}
                </button>
              )}
              {!open && !rule?.closed && price !== undefined && !canBuy && <span className="text-xs text-game-ink-dim">🪙 {price} moedas</span>}
              {!open && !rule?.closed && price === undefined && <span className="text-xs text-game-ink-dim">Nível {rule?.level}</span>}
            </div>
          );
        })}
      </div>
      {msg && <p role="status" className="mt-2 text-center text-sm font-semibold text-game-ink">{msg}</p>}
    </div>
  );
}

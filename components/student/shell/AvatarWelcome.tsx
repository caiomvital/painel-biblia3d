'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useState } from 'react';
import { MASCOT_NAME, Mascot } from '@/components/ui/game';
import { playSound } from '@/components/ui/game/sound-store';
import { setAvatar, type AvatarKind } from '../avatar';

const OPTIONS: { kind: AvatarKind; label: string; img: string | null }[] = [
  { kind: 'menina', label: 'Menina', img: '/ui/avatar-menina-v2.webp' },
  { kind: 'menino', label: 'Menino', img: '/ui/avatar-menino-v2.webp' },
  { kind: 'lofi', label: MASCOT_NAME, img: null },
];

/** Primeiro acesso (enquanto o banco não tem a escolha): o aluno escolhe quem aparece no topo. Dá para trocar depois no Perfil. */
export function AvatarWelcome({ saved }: { saved: AvatarKind | null }) {
  const [picked, setPicked] = useState(false);
  if (saved || picked) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Escolha seu Avatar" data-testid="avatar-welcome"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-4 text-center shadow-[0_0_24px_rgb(124_77_255/0.55)]">
        <h2 className="rounded-2xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 font-[family-name:var(--font-game-title)] text-xl italic leading-tight text-[#3b2200] shadow-[0_3px_0_#b36b00]">Escolha seu Avatar</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {OPTIONS.map((a) => (
            <button key={a.kind} type="button" aria-label={a.label} data-testid={`welcome-${a.kind}`} onClick={() => { playSound('tap'); setPicked(true); void setAvatar(a.kind); }}
              className="game-press flex items-center justify-center rounded-2xl border-2 border-game-line bg-game-surface-2 p-2 focus-visible:outline-3 focus-visible:outline-white">
              {a.img ? <img src={a.img} alt="" draggable={false} className="size-20 object-contain" /> : <div className="grid size-20 place-items-center"><Mascot size={4} /></div>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

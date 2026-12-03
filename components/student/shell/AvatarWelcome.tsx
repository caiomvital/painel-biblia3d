'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useState } from 'react';
import type { AvatarKind } from '../avatar';
import { AvatarPicker } from '../AvatarPicker';


/** Primeiro acesso (enquanto o banco não tem a escolha): o aluno escolhe quem aparece no topo. Dá para trocar depois no Perfil. */
export function AvatarWelcome({ saved, level = 1, owned = [] }: { saved: AvatarKind | null; level?: number; owned?: readonly string[] }) {
  const [picked, setPicked] = useState(false);
  if (saved || picked) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Escolha seu Avatar" data-testid="avatar-welcome"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <div className="w-full max-w-sm rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-4 text-center shadow-[0_0_24px_rgb(124_77_255/0.55)]">
        <h2 className="rounded-2xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 font-[family-name:var(--font-game-title)] text-xl italic leading-tight text-[#3b2200] shadow-[0_3px_0_#b36b00]">Escolha seu Avatar</h2>
        <div className="mt-3"><AvatarPicker current={null} level={level} coins={0} owned={owned} canBuy={false} testPrefix="welcome" onPick={() => setPicked(true)} /></div>
      </div>
    </div>
  );
}

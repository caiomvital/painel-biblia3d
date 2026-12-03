'use client';
/* eslint-disable @next/next/no-img-element */

import React from 'react';
import { LiveMascot, Mascot } from '@/components/ui/game';
import type { AvatarKind } from './avatar';

/** Cabeça do Davi (arte oficial) com faixa ou coroa por cima. Mesma posição do tutor (rosto 201x166). */
function DaviHead({ crown }: { crown?: boolean }) {
  return (
    <span className="relative block size-full" aria-hidden="true">
      <span className="absolute inset-[6%] top-[14%] block">
        <img src="/davi/rosto-feliz.png" alt="" draggable={false} className="absolute inset-0 size-full object-contain" />
        {crown ? (
          <img src="/davi/acc-coroa-ouro.png" alt="" draggable={false} className="absolute left-[8%] top-[-30%] w-[84%]" />
        ) : (
          <img src="/davi/faixa.png" alt="" draggable={false} className="absolute left-[17.5%] top-[22.8%] w-[64.7%]" />
        )}
      </span>
    </span>
  );
}

/** A carinha de um avatar, preenchendo o espaço do pai. Serve para o topo, o Perfil e a escolha. */
export function AvatarFace({ kind }: { kind: AvatarKind }) {
  switch (kind) {
    case 'menina':
    case 'menino':
      return <img src={`/ui/avatar-${kind}-v2.webp`} alt="" draggable={false} className="size-full object-contain" />;
    case 'davi':
    case 'davi-rei':
      return <span className="grid size-full place-items-center rounded-[0.9rem] border-2 border-[#ffd54a] bg-gradient-to-b from-[#3b2f9a] to-[#1d1654]"><DaviHead crown={kind === 'davi-rei'} /></span>;
    case 'lofi-dourado':
      return <span className="grid size-full place-items-center rounded-[0.9rem] border-2 border-[#ffd23f] bg-[#fff3c4]"><Mascot bare size={2} look={{ color: 'color-dourado' }} label="" /></span>;
    default:
      return <span className="grid size-full place-items-center rounded-[0.9rem] border-2 border-[#59c8ff] bg-[#bfe9ff]"><LiveMascot bare size={2} label="" /></span>;
  }
}

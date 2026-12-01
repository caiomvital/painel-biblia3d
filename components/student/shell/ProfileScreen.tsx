'use client';

import React from 'react';
import { Button, Card, MASCOT_NAME, Mascot } from '@/components/ui/game';
import type { KidsHomeData } from '../kids-api';
import type { View } from './views';
import { InstallAppCard } from './InstallAppCard';
import { setAvatar, useAvatar, type AvatarKind } from '../avatar';

const AVATARS: { kind: AvatarKind; label: string; img: string | null }[] = [
  { kind: 'menina', label: 'Menina', img: '/ui/avatar-menina.webp' },
  { kind: 'menino', label: 'Menino', img: '/ui/avatar-menino.webp' },
  { kind: 'lofi', label: MASCOT_NAME, img: null },
];

export function ProfileScreen({ home, onGo, onLogout }: { home: KidsHomeData; onGo: (v: View) => void; onLogout?: () => void }) {

  const avatar = useAvatar();
  return (
    <div className="space-y-4" data-testid="profile-screen">
      <div className="flex flex-col items-center text-center">
        <Mascot size={7.5} />
        <h1 className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide">{home.firstName}</h1>
        <p className="flex max-w-full items-baseline justify-center gap-1 text-game-ink-dim">
            {home.className && <span className="min-w-0 truncate" title={home.className}>{home.className}</span>}
            <span className="shrink-0">{home.className ? '· ' : ''}Nível {home.level}</span>
          </p>
      </div>

      <Card title={`Meu ${MASCOT_NAME}`}>
        <p className="text-game-ink-dim">Troque a cor, o acessório, o fundo e a moldura com os itens que você ganhou.</p>
        <Button className="mt-3" onClick={() => onGo('wardrobe')} data-testid="profile-wardrobe">Personalizar e ver coleção</Button>
      </Card>

      <Card title="Meu avatar">
        <p className="text-game-ink-dim">Escolha a carinha que aparece no topo.</p>
        <div role="radiogroup" aria-label="Avatar" className="mt-3 grid grid-cols-3 gap-2">
          {AVATARS.map((a) => (
            <button key={a.kind} type="button" role="radio" aria-checked={avatar === a.kind} data-testid={`avatar-${a.kind}`} onClick={() => setAvatar(a.kind)}
              className={`game-press flex flex-col items-center gap-1 rounded-2xl border-2 p-2 font-bold ${avatar === a.kind ? 'border-[#ffd54a] bg-[#ffd54a]/15' : 'border-game-line bg-game-surface-2'}`}>
              {a.img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.img} alt="" draggable={false} className="size-16 object-contain" />
              ) : <Mascot size={3.5} />}
              {a.label}
            </button>
          ))}
        </div>
      </Card>

      <InstallAppCard />

      {onLogout && <Button variant="danger" onClick={onLogout}>Sair</Button>}

    </div>
  );
}

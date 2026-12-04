'use client';

import React from 'react';
import { Button, Card, MASCOT_NAME, Mascot } from '@/components/ui/game';
import type { KidsHomeData } from '../kids-api';
import type { View } from './views';
import { InstallAppCard } from './InstallAppCard';
import { useAvatar } from '../avatar';
import { AvatarPicker } from '../AvatarPicker';


export function ProfileScreen({ home, onGo, onLogout, onRefresh }: { home: KidsHomeData; onGo: (v: View) => void; onLogout?: () => void; onRefresh?: () => void }) {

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
        <p className="text-game-ink-dim">Escolha a carinha que aparece no topo. Os bloqueados abrem com nível ou moedas.</p>
        <div className="mt-3"><AvatarPicker current={avatar} level={home.level} coins={home.coins.available} owned={home.unlocked} onChanged={onRefresh} /></div>
      </Card>

      <InstallAppCard />

      {onLogout && <Button variant="primary" onClick={onLogout}>Sair</Button>}

    </div>
  );
}

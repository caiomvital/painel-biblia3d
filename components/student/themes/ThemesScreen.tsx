'use client';
import React, { useState } from 'react';
import { Button, Card } from '@/components/ui/game';
import { BackArrow } from '@/components/ui/game/BackArrow';
import { useUserPreferences } from '@/components/layout/UserPreferences';
import { THEMES, isThemeUnlocked, type ThemeDef } from '@/lib/game-themes';
import { COSMETICS } from '@/lib/cosmetics';
import type { KidsHomeData } from '../kids-api';
import { ThemeScene } from './scenes';

const SECTIONS: { title: string; hint: string; match: (t: ThemeDef) => boolean }[] = [
  { title: 'Temas livres', hint: 'Escolha à vontade.', match: (t) => t.price === undefined && (t.group === 'livre' || t.group === 'lofi') },
  { title: 'Temas para comprar', hint: 'Compre com as suas moedas e fique com o tema para sempre.', match: (t) => t.price !== undefined },
  { title: 'Temas para desbloquear', hint: 'Suba de nível para abrir.', match: (t) => t.group === 'desbloqueavel' },
];

export function ThemesScreen({ home, onBack, onRefresh }: { home: KidsHomeData; onBack: () => void; onRefresh?: () => void }) {
  const { preferences, ready, saving, save, error } = useUserPreferences();
  const [msg, setMsg] = useState('');
  const [buying, setBuying] = useState(false);
  const buy = async (t: ThemeDef) => {
    setBuying(true); setMsg('');
    try {
      const res = await fetch('/api/kids/unlocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: `theme:${t.id}` }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível comprar.');
      setMsg(`O tema ${t.name} é seu!`); onRefresh?.();
    } catch (e) { setMsg(e instanceof Error ? e.message : 'Não foi possível comprar.'); }
    finally { setBuying(false); }
  };
  const apply = (patch: Partial<typeof preferences>) => void save({ ...preferences, ...patch }).catch(() => undefined);

  return (
    <div className="space-y-4" data-testid="themes-screen">
      <BackArrow onClick={onBack} />
      <h1 className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide">Meu tema</h1>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}
      {msg && <div role="status" className="rounded-game border-2 border-game-line bg-game-surface p-3 font-semibold">{msg}</div>}

      {SECTIONS.map((section) => (
        <Card key={section.title} title={section.title}>
          <p className="mb-3 text-game-ink-dim">{section.hint}</p>
          <ul className="grid grid-cols-2 gap-3">
            {THEMES.filter(section.match).map((t) => {
              const unlocked = isThemeUnlocked(t, home.level, home.unlocked);
              const price = t.price;
              const active = preferences.theme === t.id;
              return (
                <li key={t.id}>
                  <button type="button" disabled={!ready || saving || !unlocked} aria-pressed={active} data-testid={`theme-${t.id}`}
                    onClick={() => apply({ theme: t.id })}
                    className={`flex w-full flex-col gap-2 rounded-game border-2 p-2 text-left transition-transform active:scale-[0.98] ${active ? 'border-game-primary' : 'border-game-line'} ${unlocked ? '' : 'opacity-60'}`}>
                    <span className="relative block aspect-video overflow-hidden rounded-xl border border-game-line" aria-hidden>
                      <ThemeScene id={t.id} tint={COSMETICS.find((c) => c.code === home.mascotLook.color)?.tint} className="absolute inset-0 h-full w-full" />
                      {!unlocked && <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-3xl">🔒</span>}
                    </span>
                    <span className="font-semibold leading-tight">{t.name}</span>
                    <span className="text-sm leading-tight text-game-ink-dim">
                      {unlocked ? (active ? '✔ Em uso' : t.blurb) : price !== undefined ? `🔒 ${price} moedas` : `🔒 Abre no nível ${t.unlockLevel} (você está no ${home.level})`}
                    </span>
                  </button>
                  {!unlocked && price !== undefined && (
                    <button type="button" disabled={buying || home.coins.available < price} onClick={() => void buy(t)} data-testid={`theme-buy-${t.id}`}
                      className="game-press mt-2 w-full rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 text-sm font-extrabold text-[#3b2200] shadow-[0_2px_0_#b36b00] disabled:cursor-not-allowed disabled:opacity-50">
                      {home.coins.available < price ? `Faltam ${price - home.coins.available} moedas` : `Comprar · ${price} moedas`}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}

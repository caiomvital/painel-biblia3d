'use client';

import React from 'react';
import { LiveMascot } from '@/components/ui/game';
import { playSound } from '@/components/ui/game/sound-store';
import type { View } from './views';

type Item = { view: View; testId: string; label: string; art: string };

/** Os quatro botões da jornada (arte do Diógenes). */
const ITEMS: Item[] = [
  { view: 'quests', testId: 'nav-quests', label: 'Desafios', art: '/jornada/btn-desafios.webp' },
  { view: 'learned', testId: 'nav-learned', label: 'O que aprendi', art: '/jornada/btn-aprendi.webp' },
  { view: 'games', testId: 'nav-games', label: 'Meus Jogos', art: '/jornada/btn-jogos.webp' },
  { view: 'auction', testId: 'nav-auction', label: 'Leilão', art: '/jornada/btn-leilao.webp' },
];

/** A qual botão da jornada a tela pertence (a Área dos pais fica dentro de "O que aprendi"). */
function section(view: View): View | null {
  if (view === 'parents' || view === 'syllabus') return 'learned';
  return ITEMS.some((it) => it.view === view) ? view : null;
}

/**
 * Rodapé: na tela inicial mostra todos os botões da jornada; nas outras telas, todos menos o da tela em que o aluno está,
 * mais o Lofi, que leva de volta ao início.
 */
export function FooterNav({ view, onGo }: { view: View; onGo: (v: View) => void }) {
  const here = section(view);
  const items = ITEMS.filter((it) => it.view !== here);
  const showHome = view !== 'home';
  const count = items.length + (showHome ? 1 : 0);
  return (
    <nav aria-label="Menu principal" data-testid="footer-nav"
      className={`fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#7d5cff]/60 bg-[#1b1550]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_18px_rgb(0_0_0/0.35)] backdrop-blur lg:inset-x-auto lg:bottom-4 lg:left-1/2 lg:-translate-x-1/2 lg:rounded-3xl lg:border-2 lg:px-3 lg:pb-2 ${view === 'home' ? 'lg:hidden' : ''}`}>
      <ul className="mx-auto grid max-w-xl items-center gap-1.5 lg:flex lg:max-w-none" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {items.map((it) => (
          <li key={it.view} className="min-w-0 lg:w-24">
            <button type="button" data-testid={it.testId} aria-label={it.label}
              onClick={() => { playSound('tap'); onGo(it.view); }}
              className="game-press block w-full rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.art} alt="" draggable={false} className="aspect-[1.22/1] w-full object-fill drop-shadow-[0_3px_3px_rgb(0_0_0/0.4)]" />
            </button>
          </li>
        ))}
        {showHome && (
          <li className="min-w-0 lg:w-24">
            <button type="button" data-testid="go-home" aria-label="Início" onClick={() => { playSound('tap'); onGo('home'); }}
              className="game-press flex aspect-[1.22/1] w-full items-center justify-center rounded-2xl border-2 border-[#7d5cff]/70 bg-gradient-to-b from-[#3a2f86] to-[#241d5c] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white">
              <LiveMascot bare size={3} label="" />
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

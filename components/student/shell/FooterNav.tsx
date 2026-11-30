'use client';

import React from 'react';
import { HomeIcon } from '@/components/ui/game';
import { playSound } from '@/components/ui/game/sound-store';
import type { View } from './views';

type Item = { view: View; testId: string; label: string; art?: string };

/** Os quatro botões da jornada (arte do Diógenes) e o botão provisório dos pais. */
const ITEMS: Item[] = [
  { view: 'quests', testId: 'nav-quests', label: 'Desafios', art: '/jornada/btn-desafios.webp' },
  { view: 'learned', testId: 'nav-learned', label: 'O que aprendi', art: '/jornada/btn-aprendi.webp' },
  { view: 'games', testId: 'nav-games', label: 'Meus Jogos', art: '/jornada/btn-jogos.webp' },
  { view: 'auction', testId: 'nav-auction', label: 'Leilão', art: '/jornada/btn-leilao.webp' },
  { view: 'parents', testId: 'nav-parents', label: 'Área dos pais' },
];

function current(view: View): View {
  if (view === 'syllabus') return 'parents';
  return view;
}

/**
 * Rodapé das telas internas: os mesmos botões da tela inicial, sempre à mão.
 * Tocar no botão da tela em que o aluno já está leva de volta ao início.
 */
export function FooterNav({ view, onGo }: { view: View; onGo: (v: View) => void }) {
  const here = current(view);
  const inItems = ITEMS.some((it) => it.view === here);
  return (
    <nav aria-label="Menu principal" data-testid="footer-nav"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-game-line bg-game-surface/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_18px_rgb(0_0_0/0.35)] backdrop-blur">
      <ul className={`mx-auto grid max-w-xl items-end gap-1.5 ${inItems ? 'grid-cols-5' : 'grid-cols-6'}`}>
        {!inItems && (
          <li className="min-w-0">
            <button type="button" data-testid="go-home" aria-label="Voltar para o início" onClick={() => { playSound('tap'); onGo('home'); }}
              style={{ backgroundImage: 'linear-gradient(180deg,#ffd54a 0%,#ffa400 100%)', borderColor: '#fff2b8', ['--btn-edge' as string]: '#b36b00' }}
              className="game-btn game-press flex aspect-[1.22/1] w-full items-center justify-center rounded-2xl border-2 text-[#3b2200] focus-visible:outline-3 focus-visible:outline-white [&_svg]:size-7"><HomeIcon /></button>
          </li>
        )}
        {ITEMS.map((it) => {
          const active = here === it.view;
          return (
            <li key={it.view} className="min-w-0">
              <button type="button" data-testid={it.testId} aria-label={active ? `${it.label} (voltar para o início)` : it.label} aria-current={active ? 'page' : undefined}
                onClick={() => { playSound('tap'); onGo(active ? 'home' : it.view); }}
                className={`game-press relative flex w-full flex-col items-center rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${active ? '-translate-y-1 drop-shadow-[0_0_10px_rgb(255_213_74/0.9)]' : 'opacity-90'}`}>
                {it.art ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.art} alt="" draggable={false} className="aspect-[1.22/1] w-full object-fill drop-shadow-[0_3px_3px_rgb(0_0_0/0.4)]" />
                ) : (
                  <span aria-hidden="true" style={{ backgroundImage: 'linear-gradient(180deg,#ff8fa8 0%,#d63d6a 100%)', borderColor: '#ffd0dc', ['--btn-edge' as string]: '#8c1f40' }}
                    className="game-btn flex aspect-[1.22/1] w-full flex-col items-center justify-center rounded-2xl border-2 text-white">
                    <span className="text-3xl leading-none">👪</span>
                    <span className="font-[family-name:var(--font-game-title)] text-sm leading-tight [text-shadow:0_2px_0_rgb(0_0_0/0.35)]">Pais</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

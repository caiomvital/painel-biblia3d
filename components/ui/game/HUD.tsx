'use client';

import React from 'react';
import { levelProgress } from '@/lib/level';
import { AnimatedNumber } from './AnimatedNumber';
import { CoinIcon, TrophyIcon } from './icons';
import { LiveMascot } from './Mascot';
import { XPBar } from './XPBar';

export interface HUDProps {
  /** Fichas (moedas) que a criança pode gastar. */
  coins: number;
  /** Pontos totais (definem o nível e o ranking). */
  points: number;
  /** Conteúdo extra à direita (ex.: botão de som). */
  actions?: React.ReactNode;
  /** Se informado, o círculo do nível vira o botão que abre o perfil (discreto, sem aba própria). */
  onProfile?: () => void;
  /** O perfil está aberto (marca o círculo do nível). */
  profileActive?: boolean;
  /** Primeiro nome do aluno (mostrado ao lado do avatar). */
  name?: string;
  className?: string;
  /** Computador: a barra usa a largura toda do conteúdo (ao lado do menu lateral). */
  wide?: boolean;
}

/** Barra fixa no topo (desenho do Diógenes): avatar, nome e pontos; fichas e menu; escudo do nível com a barra de XP. */
export function HUD({ coins, points, actions, onProfile, profileActive = false, name, className = '', wide = false }: HUDProps) {
  const { level, xpIntoLevel, xpForLevel } = levelProgress(points);
  const pill = 'rounded-full border-2 border-[#7d5cff]/70 bg-gradient-to-b from-[#3a2f86] to-[#241d5c] text-game-ink shadow-[0_2px_0_rgb(10_8_50/0.6)]';
  const who = (<>
    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#59c8ff] bg-[#bfe9ff] sm:size-12" aria-hidden="true"><LiveMascot bare size={2} label="" /></span>
    <span className="min-w-0 text-left leading-tight">
      {name && <span className="block max-w-[7rem] truncate font-[family-name:var(--font-game-title)] text-base sm:max-w-[12rem] sm:text-lg">{name}</span>}
      <span className="flex items-center gap-1 text-sm font-bold text-[#ffd54a]"><TrophyIcon width="1em" height="1em" /><AnimatedNumber value={points} /></span>
    </span>
  </>);
  return (
    <header className={`sticky top-0 z-30 border-b-2 border-game-line bg-game-bg/95 px-3 py-1.5 backdrop-blur sm:py-2 ${className}`}>
      <div className={`mx-auto flex ${wide ? 'max-w-3xl lg:max-w-7xl' : 'max-w-3xl'} flex-wrap items-center gap-x-2 gap-y-1.5 sm:flex-nowrap sm:gap-x-3`}>
        {onProfile ? (
          <button type="button" onClick={onProfile} aria-label={`Perfil de ${name ?? 'aluno'}, ${points} pontos`} aria-current={profileActive ? 'page' : undefined} data-testid="hud-profile"
            className={`${pill} game-press flex min-w-0 items-center gap-2 py-1 pl-1 pr-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${profileActive ? 'ring-4 ring-white/70' : ''}`}>{who}</button>
        ) : (
          <div className={`${pill} flex min-w-0 items-center gap-2 py-1 pl-1 pr-4`} aria-label={`${points} pontos`}>{who}</div>
        )}

        <div className="order-last flex min-w-0 basis-full items-center gap-2 sm:order-none sm:basis-0 sm:flex-1">
          <span className="relative grid h-11 w-9 shrink-0 place-items-center sm:h-12 sm:w-10" role="img" aria-label={`Nível ${level}`}>
            <svg viewBox="0 0 40 48" className="absolute inset-0 size-full drop-shadow-[0_2px_0_rgb(120_70_0/0.7)]" aria-hidden="true">
              <path d="M20 2 36 8v16c0 10-7 18-16 22C11 42 4 34 4 24V8z" fill="#ffc21a" stroke="#fff2b8" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
            <span className="relative font-[family-name:var(--font-game-title)] text-xl leading-none text-[#3b2200]">{level}</span>
          </span>
          <div className="min-w-0 flex-1"><XPBar value={xpIntoLevel} max={xpForLevel} /></div>
        </div>

        <div className={`${pill} ml-auto flex shrink-0 items-center gap-1.5 px-3 py-1.5 sm:ml-0`} aria-label={`${coins} fichas`} data-easter="coin">
          <CoinIcon className="text-game-coin" width="1.3em" height="1.3em" />
          <AnimatedNumber value={coins} className="font-[family-name:var(--font-game-title)] text-base sm:text-lg" />
        </div>

        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

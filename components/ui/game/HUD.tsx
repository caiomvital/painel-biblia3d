'use client';
/* eslint-disable @next/next/no-img-element */

import React from 'react';
import { levelProgress } from '@/lib/level';
import { AnimatedNumber } from './AnimatedNumber';
import { TrophyIcon } from './icons';
import { LiveMascot } from './Mascot';
import { useAvatar } from '@/components/student/avatar';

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

/** Barra fixa no topo, com a arte do Diógenes: avatar, nome e pontos; fichas e menu; escudo do nível com a régua de XP. */
export function HUD({ coins, points, actions, onProfile, profileActive = false, name, className = '', wide = false }: HUDProps) {
  const { level, xpIntoLevel, xpForLevel } = levelProgress(points);
  const avatar = useAvatar();
  const pct = Math.max(0, Math.min(100, Math.round((xpIntoLevel / Math.max(1, xpForLevel)) * 100)));
  const who = (<>
    <img src="/ui/topo-placa-v2.webp" alt="" draggable={false} className="absolute inset-y-0 left-[3.1rem] h-full w-[calc(100%-3.1rem)] object-fill" />
    <span className="absolute left-0 top-0 z-10 grid h-full aspect-square place-items-center overflow-hidden rounded-[0.9rem]" aria-hidden="true">
      {avatar === 'lofi' ? (
        <span className="grid size-full place-items-center rounded-[0.9rem] border-2 border-[#59c8ff] bg-[#bfe9ff]"><LiveMascot bare size={2} label="" /></span>
      ) : (
        <img src={`/ui/avatar-${avatar}-v2.webp`} alt="" draggable={false} className="size-full object-contain" />
      )}
    </span>
    <span className="relative z-10 ml-[4.1rem] flex min-w-0 flex-col justify-center text-left leading-tight">
      {name && <span className="block max-w-[5.5rem] truncate font-[family-name:var(--font-game-title)] text-base min-[400px]:max-w-[7rem] sm:max-w-[12rem] sm:text-lg">{name}</span>}
      <span className="flex items-center gap-1 text-sm font-bold text-[#ffd54a]"><TrophyIcon width="1em" height="1em" /><AnimatedNumber value={points} /></span>
    </span>
  </>);
  const box = 'relative flex h-14 min-w-[9rem] items-center pr-3 sm:h-16 sm:min-w-[13rem] sm:pr-4';
  return (
    <header className={`sticky top-0 z-30 border-b-2 border-game-line bg-game-bg/95 px-3 py-1.5 backdrop-blur sm:py-2 ${className}`}>
      <div className={`mx-auto flex ${wide ? 'max-w-3xl lg:max-w-7xl' : 'max-w-3xl'} flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap sm:gap-x-3`}>
        {onProfile ? (
          <button type="button" onClick={onProfile} aria-label={`Perfil de ${name ?? 'aluno'}, ${points} pontos`} aria-current={profileActive ? 'page' : undefined} data-testid="hud-profile"
            className={`${box} game-press rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${profileActive ? 'ring-4 ring-white/70' : ''}`}>{who}</button>
        ) : (
          <div className={box} aria-label={`${points} pontos`}>{who}</div>
        )}

        <div className="order-last flex min-w-0 basis-full items-center gap-1 sm:order-none sm:basis-0 sm:flex-1">
          <span className="relative grid h-12 w-11 shrink-0 place-items-center sm:h-14 sm:w-12" role="img" aria-label={`Nível ${level}`}>
            <img src="/ui/escudo-nivel.webp" alt="" draggable={false} className="absolute inset-0 size-full object-contain" />
            <span className="relative font-[family-name:var(--font-game-title)] text-xl leading-none text-[#3b2200]">{level}</span>
          </span>
          <div className="relative h-9 min-w-0 flex-1 sm:h-10" role="progressbar" aria-valuemin={0} aria-valuemax={xpForLevel} aria-valuenow={xpIntoLevel}>
            <img src="/ui/regua-xp.webp" alt="" draggable={false} className="absolute inset-0 size-full object-fill" />
            <span className="absolute inset-y-[22%] left-[2.5%] right-[2.5%]">
              <img src="/ui/xp-preenchimento.webp" alt="" draggable={false} className="h-full object-fill transition-[width] duration-500" style={{ width: `${pct}%`, minWidth: pct > 0 ? '1.5rem' : 0 }} />
            </span>
            <span className="absolute inset-0 grid place-items-center font-[family-name:var(--font-game-title)] text-sm [text-shadow:0_2px_0_rgb(10_10_60/0.8)]">{xpIntoLevel} / {xpForLevel}</span>
          </div>
        </div>

        <div className="relative ml-auto flex h-12 w-[6.5rem] shrink-0 items-center sm:ml-0 sm:h-14 sm:w-[9rem]" aria-label={`${coins} fichas`} data-easter="coin">
          <img src="/ui/pilula-fichas.webp" alt="" draggable={false} className="absolute inset-0 size-full object-fill" />
          <AnimatedNumber value={coins} className="relative ml-[3rem] font-[family-name:var(--font-game-title)] text-lg sm:text-xl" />
        </div>

        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

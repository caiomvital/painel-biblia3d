'use client';

import React from 'react';
import { playSound } from '@/components/ui/game/sound-store';

/** Cores dos quatro botões da jornada: degradê, "pé" de sombra e brilho do contorno. */
const TONE = {
  blue: { bg: 'linear-gradient(180deg,#59c8ff 0%,#2a82ee 100%)', edge: '#1349a8', ring: '#bfe9ff' },
  orange: { bg: 'linear-gradient(180deg,#ffbe4d 0%,#f1700e 100%)', edge: '#a8480a', ring: '#ffe1a8' },
  teal: { bg: 'linear-gradient(180deg,#3fd9c4 0%,#12877f 100%)', edge: '#0a5650', ring: '#bff5ec' },
  gold: { bg: 'linear-gradient(180deg,#ffd95a 0%,#d98a0b 100%)', edge: '#8a5206', ring: '#fff0b8' },
  rose: { bg: 'linear-gradient(180deg,#ff8fa8 0%,#d63d6a 100%)', edge: '#8c1f40', ring: '#ffd0dc' },
  green: { bg: 'linear-gradient(180deg,#5fdc72 0%,#1f9b46 100%)', edge: '#0f672b', ring: '#c4f5cc' },
} as const;

export type JourneyTone = keyof typeof TONE;

/**
 * Botão grande da tela inicial (faixa colorida com ícone 3D e nome). A `hint` não aparece na tela: só vai no nome do botão, para leitor de tela.
 * Afunda e brilha ao toque (.game-press). `glow` faz o botão pulsar quando há algo novo para fazer.
 */
export function JourneyButton({ tone, img, art, emoji, title, hint, onClick, disabled: disabledProp, soon, glow, testId, className = '', grid, done, row }: {
  tone: JourneyTone; img?: string; /** Arte pronta do botão inteiro (ícone, nome e brilho). Com ela, o botão é só a imagem, na proporção do desenho. */ art?: string; emoji?: string; title: string; hint: string; onClick: () => void;
  disabled?: boolean; glow?: boolean; testId: string; className?: string;
  /** Ainda não existe: fica visível, apagado e sem ação, com "Em breve" por cima. */
  soon?: boolean;
  /** Versão quadrada da grade 2x2 (app instalado): ícone em cima, nome e dica embaixo. Sem isso, é a faixa larga. */
  grid?: boolean;
  /** Já foi feito hoje: mostra um ✔ verde no canto (no lugar do texto). */
  done?: boolean;
  /** Faixa baixa (ícone ao lado do nome), usada nos extras do computador. */
  row?: boolean;
}) {
  const disabled = disabledProp || soon;
  const soonBadge = soon ? (
    <span data-testid={`${testId}-soon`} className="pointer-events-none absolute right-5 top-1/2 z-10 -translate-y-1/2 rotate-3 rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-4 py-1 text-base font-extrabold uppercase tracking-wide text-[#3b2200] shadow-[0_3px_0_#b36b00]">Em breve</span>
  ) : null;
  // "Em breve": o botão fica apagado e sem ação; o selo é irmão do botão (não herda o apagado).
  const wrap = (btn: React.ReactElement) => (soon ? <div className="relative min-w-0">{btn}{soonBadge}</div> : btn);
  const check = done ? (
    <span aria-hidden="true" data-testid={`${testId}-done`} className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full border-2 border-white bg-game-success text-xl font-bold leading-none text-white shadow">✓</span>
  ) : null;
  const t = TONE[tone];
  if (art) {
    return wrap(
      <button
        type="button"
        data-testid={testId}
        aria-label={`${title}. ${hint}`}
        disabled={disabled}
        onClick={() => { playSound('tap'); onClick(); }}
        className={`game-press relative block aspect-[1.22/1] w-full min-w-0 rounded-[2rem] disabled:cursor-not-allowed disabled:opacity-60 disabled:saturate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${glow ? 'game-glow' : ''} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={art} alt="" draggable={false} className="size-full object-fill drop-shadow-[0_4px_4px_rgb(0_0_0/0.4)]" />
        {check}
      </button>
    );
  }
  if (grid) {
    return wrap(
      <button
        type="button"
        data-testid={testId}
        aria-label={`${title}. ${hint}`}
        disabled={disabled}
        onClick={() => { playSound('tap'); onClick(); }}
        style={{ backgroundImage: t.bg, borderColor: t.ring, ['--btn-edge' as string]: t.edge }}
        className={`game-btn game-press relative flex min-h-0 ${soon ? 'w-full' : ''} ${row ? 'h-20 flex-row gap-3 [@media(max-height:820px)]:h-16' : 'flex-col gap-1'} items-center justify-center overflow-hidden rounded-[1.75rem] border-2 p-3 text-center text-white font-[family-name:var(--font-game-body)] disabled:cursor-not-allowed disabled:opacity-60 disabled:saturate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${glow ? 'game-glow' : ''} ${className}`}
      >
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" draggable={false} className={row ? 'h-14 w-auto flex-none object-contain drop-shadow-[0_3px_3px_rgb(0_0_0/0.35)]' : "min-h-8 w-auto max-w-[60%] flex-1 object-contain drop-shadow-[0_3px_3px_rgb(0_0_0/0.35)]"} />
        ) : (
          <span aria-hidden="true" className={`flex min-h-8 ${row ? 'flex-none' : 'flex-1'} items-center text-4xl leading-none [@media(min-height:900px)]:text-6xl drop-shadow-[0_3px_3px_rgb(0_0_0/0.35)]`}>{emoji}</span>
        )}
        <span className="font-[family-name:var(--font-game-title)] text-xl leading-tight tracking-wide [text-shadow:0_2px_0_rgb(0_0_0/0.35),0_0_6px_rgb(0_0_0/0.25)]">{title}</span>
        {check}
      </button>
    );
  }
  return wrap(
    <button
      type="button"
      data-testid={testId}
      aria-label={`${title}. ${hint}`}
      disabled={disabled}
      onClick={() => { playSound('tap'); onClick(); }}
      style={{ backgroundImage: t.bg, borderColor: t.ring, ['--btn-edge' as string]: t.edge }}
      className={`game-btn game-press relative flex min-h-0 w-full items-center gap-3 rounded-[1.75rem] border-2 py-2 pl-3 pr-3 text-left text-white font-[family-name:var(--font-game-body)] disabled:cursor-not-allowed disabled:opacity-60 disabled:saturate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white ${glow ? 'game-glow' : ''} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img ?? ''} alt="" draggable={false} className="h-full max-h-20 min-h-10 w-auto shrink-0 object-contain drop-shadow-[0_3px_3px_rgb(0_0_0/0.35)]" />
      <span className="min-w-0 flex-1">
        <span className="block font-[family-name:var(--font-game-title)] text-[1.7rem] leading-none tracking-wide [text-shadow:0_2px_0_rgb(0_0_0/0.35),0_0_6px_rgb(0_0_0/0.25)] [@media(max-height:700px)]:text-2xl">{title}</span>
      </span>
      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[0.9rem] border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] shadow-[0_3px_0_#b36b00] [@media(max-height:700px)]:size-9">
        <svg viewBox="0 0 24 24" className="size-5 translate-x-px fill-[#3b2200]"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></svg>
      </span>
    </button>
  );
}

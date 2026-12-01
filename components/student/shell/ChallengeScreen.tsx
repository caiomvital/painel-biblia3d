'use client';

import React, { useState } from 'react';
import type { KidsHomeData } from '../kids-api';
import { QuizPlayer } from '../quests/QuizPlayer';
import type { RewardSummaryData } from '@/lib/reward-summary';

/** Desafio: abre direto nas perguntas (sem tela de escolha). O desafio da semana, quando existe, fica a um toque. */
export function ChallengeScreen({ home, onError, onRefresh, onReward, onExit, onPlaying }: {
  home: KidsHomeData; onError: (m: string) => void; onRefresh: () => void; onReward?: (s: RewardSummaryData) => void; onExit?: () => void; onPlaying?: (playing: boolean) => void;
}) {
  const [kind, setKind] = useState<'daily' | 'weekly'>('daily');
  return (
    <div className="space-y-4" data-testid="challenge-screen">
      <header className="flex flex-col items-center">
        <h1 className="w-[min(100%,22rem)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jornada/d-faixa.webp" alt="Desafio" draggable={false} className="[mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] w-full drop-shadow-[0_0_14px_rgb(124_77_255/0.6)]" />
        </h1>
      </header>
      <div role="group" aria-label="Qual desafio" className="flex gap-2">
        {([['daily', 'Do dia'], ['weekly', 'Da semana']] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className="game-press relative focus-visible:outline-3 focus-visible:outline-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/jornada/d-${kind === k ? 'aba-on' : 'aba-off'}.webp`} alt="" draggable={false} className="h-12 w-auto" />
            <span className={`absolute inset-0 grid place-items-center px-3 text-lg font-bold ${kind === k ? 'text-[#3a2300]' : 'text-white [text-shadow:0_2px_0_rgb(10_10_60/0.6)]'}`}>{label}</span>
          </button>
        ))}
      </div>
      <QuizPlayer key={kind} kind={kind} onDone={onRefresh} onError={onError} onReward={onReward} onExit={onExit} onPlaying={onPlaying}
        emptyText={kind === 'daily' ? 'Ainda não tem perguntas. Volte logo!' : 'Ainda não tem desafio da semana.'} />
    </div>
  );
}

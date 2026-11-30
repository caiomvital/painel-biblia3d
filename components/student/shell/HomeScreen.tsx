'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button, LiveMascot, MASCOT_NAME } from '@/components/ui/game';
import type { KidsHomeData } from '../kids-api';
import { NextEventCard } from './EventsScreen';
import { ChestSquare, useChests } from '../chests/ChestCard';
import { ProfileForm } from '../quests/ProfileForm';
import { JourneyButton } from './JourneyButton';
import { HomeDashboard } from './HomeDashboard';
import { useWide } from './useWide';
import type { View } from './views';

/**
 * No app instalado (celular) a tela inicial usa a grade com Dia, O que aprendi e Desafio (em destaque, largo).
 * O Quiz ao vivo é da sala de aula: só aparece na tela larga (computador), nunca no celular.
 * No celular o Desafio fica em cima e o mascote sozinho embaixo.
 */
function subscribeStandalone(cb: () => void) {
  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function useStandalone() {
  return useSyncExternalStore(subscribeStandalone, isStandalone, () => false);
}

/** O cadastro não fica aberto na tela inicial: o aluno abre quando quiser, por um botão. */
function ProfileSheet({ home, onClose, onNotice, onError, onRefresh }: {
  home: KidsHomeData; onClose: () => void; onNotice: (m: string) => void; onError: (m: string) => void; onRefresh: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label="Complete seu cadastro" onCancel={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} data-testid="profile-sheet"
      className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-game-lg border-2 border-b-4 border-game-line bg-game-surface p-0 text-game-ink shadow-2xl backdrop:bg-black/70">
      <div className="space-y-3 p-4">
        <ProfileForm home={home} onError={onError} onDone={(m) => { onNotice(m); onRefresh(); onClose(); }} />
        <Button variant="ghost" onClick={onClose} className="w-full">Agora não</Button>
      </div>
    </dialog>
  );
}

/** Tela inicial pensada para celular: três botões grandes. Os dados do aluno ficam no menu de três pontinhos. */
export function HomeScreen({ home, celebrate, onGo, onNotice, onError, onRefresh }: {
  home: KidsHomeData; celebrate: boolean; onGo: (v: View) => void;
  onNotice: (m: string) => void; onError: (m: string) => void; onRefresh: () => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const quizPending = home.quiz.available && !home.quiz.completedToday;
  const lessonOpen = !!home.lesson && !home.lesson.done;
  const pwa = useStandalone();
  const wide = useWide();
  const chest = useChests(home.points + home.level, onRefresh);

  const tail = (
    <>
      {/* No celular de tela baixa o evento é sacrificado para o Desafio e o Leilão terem espaço. */}
      <div className={wide ? '' : 'hidden'}><NextEventCard onOpen={() => onGo('events')} compact={!pwa} /></div>

        {!home.profileCompleted && (
          <button type="button" onClick={() => setProfileOpen(true)} data-testid="home-profile-open"
            className="w-full rounded-full border-2 border-dashed border-game-line px-4 py-3 text-center font-semibold text-game-ink-dim focus-visible:outline-3 focus-visible:outline-white">
            Complete seu cadastro e ganhe 20 pontos
          </button>
        )}
        {profileOpen && <ProfileSheet home={home} onClose={() => setProfileOpen(false)} onNotice={onNotice} onError={onError} onRefresh={onRefresh} />}
    </>
  );

  if (wide) return <><HomeDashboard home={home} celebrate={celebrate} onGo={onGo} chest={chest}>{tail}</HomeDashboard>{chest.portal}</>;

  return (
    <div className="space-y-4">
      <div className="flex h-[calc(100dvh-14.5rem)] min-h-80 flex-col gap-2" data-testid="home-grid">
        {/* 1. Minha jornada: o Lofi acima da faixa (desenho do Diógenes); o baú é só um detalhe no canto. */}
        <section className="relative shrink-0 pt-1">
          <div data-easter="lofi" className={`flex justify-center ${quizPending ? 'game-bounce' : ''}`}><LiveMascot bare size={pwa ? 8 : 7} cheering={celebrate} label={`${MASCOT_NAME}, o robô`} /></div>
          <div className="absolute right-0 top-2"><ChestSquare ctl={chest} /></div>
          <h1 className="relative -mt-8 mx-auto w-[min(100%,22rem)] rounded-2xl border-2 border-[#b9a4ff] bg-gradient-to-b from-[#7d5cff] to-[#4b2fc4] px-4 py-1.5 text-center font-[family-name:var(--font-game-title)] text-2xl italic uppercase tracking-wide text-white shadow-[0_3px_0_#2a1a7a,0_0_16px_rgb(124_77_255/0.6)] [text-shadow:0_2px_0_rgb(10_10_60/0.6)]">Minha jornada</h1>
        </section>

        {/* 2. Os quatro botões da jornada (arte do Diógenes), em grade, na proporção do desenho e centralizados na altura que sobra. */}
        <div className="grid min-h-0 flex-1 grid-cols-2 content-center justify-items-center gap-3 [container-type:size]">
          <JourneyButton grid art="/jornada/btn-desafios.webp" testId="home-daily" tone="teal" title="Desafios"
            hint={!home.quiz.available ? 'Ainda não tem perguntas' : quizPending ? 'Jogue e ganhe fichas!' : 'Feito hoje. Volte amanhã!'}
            onClick={() => onGo('quests')} glow={quizPending} done={home.quiz.completedToday} className="!w-[min(100%,calc((100cqh-0.75rem)*0.61))]" />
          <JourneyButton grid art="/jornada/btn-aprendi.webp" testId="home-learned" tone="orange" title="O que aprendi"
            hint={lessonOpen ? 'Novo! Conte para nós' : home.lesson ? 'Você já contou. Muito bem!' : 'Esperando a aula'}
            onClick={() => onGo('learned')} disabled={!home.lesson} glow={lessonOpen} done={!!home.lesson?.done} className="!w-[min(100%,calc((100cqh-0.75rem)*0.61))]" />
          <JourneyButton grid art="/jornada/btn-jogos.webp" testId="home-games" tone="blue" title="Meus Jogos" hint="Jogue e crie o seu"
            onClick={() => onGo('games')} className="!w-[min(100%,calc((100cqh-0.75rem)*0.61))]" />
          <JourneyButton grid art="/jornada/btn-leilao.webp" testId="home-auction-corner" tone="green" title="Leilão" hint="Dê lances com as suas fichas"
            onClick={() => onGo('auction')} className="!w-[min(100%,calc((100cqh-0.75rem)*0.61))]" />
        </div>

        {/* Evento e convite de cadastro ficam DENTRO da altura da tela: os botões encolhem e a página não rola. */}
        <div className="shrink-0 space-y-2 empty:hidden [@media(max-height:800px)]:hidden">{tail}</div>
      </div>
      {chest.portal}
    </div>
  );
}

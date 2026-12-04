'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card } from '@/components/ui/game';
import { Faixa } from './Faixa';
import { playSound } from '@/components/ui/game/sound-store';
import { kidsCall, type KidsHomeData } from '../kids-api';
import { LessonCard } from '../quests/LessonCard';

type Aula = { title: string; description: string | null; topics: string[] };

/** Cronograma: as aulas da turma, uma de cada vez, com "Aula anterior" e "Próxima aula" (desenho do Diógenes). */
function Cronograma({ home }: { home: KidsHomeData }) {
  const [aulas, setAulas] = useState<Aula[] | null>(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const d = await kidsCall('/api/kids/syllabus');
        setAulas((d.courses as { modules: Aula[] }[]).flatMap((c) => c.modules));
      } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar.'); }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  if (error) return <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>;
  if (!aulas) return <p role="status" className="py-8 text-center text-game-ink-dim">Carregando…</p>;
  if (aulas.length === 0) {
    return (
      <section aria-label="Cronograma" data-testid="cronograma-vazio" className="relative mx-auto w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ui/aviso-programatico-v1.webp" alt="" draggable={false} className="w-full" />
        <p className="absolute inset-x-[10%] bottom-[14%] top-[52%] grid place-items-center text-center text-xl font-bold leading-snug text-white [text-shadow:0_2px_0_rgb(10_10_60/0.7)] sm:text-2xl">
          O conteúdo programático ainda não foi publicado. Volte em breve!
        </p>
      </section>
    );
  }
  // Abre na aula de hoje, se o professor já registrou uma que bate com a lista; senão, na primeira.
  const today = home.lesson?.topics ?? [];
  const guess = Math.max(0, aulas.findIndex((a) => a.topics.some((t) => today.includes(t))));
  const i = Math.min(index ?? guess, aulas.length - 1);
  const aula = aulas[i];
  const go = (n: number) => { playSound('tap'); setIndex(n); };
  return (
    <section aria-label="Cronograma" data-testid="cronograma"
      className="rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-3 shadow-[0_0_18px_rgb(124_77_255/0.45)]">
      <h2 data-testid="cronograma-titulo" className="rounded-2xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 text-center font-[family-name:var(--font-game-title)] text-lg italic leading-tight text-[#3b2200] shadow-[0_3px_0_#b36b00]">{aula.title}</h2>
      {aula.topics.length > 0 ? (
        <ul className="mt-3 space-y-2 px-1">
          {aula.topics.map((t, k) => (
            <li key={k} className="flex items-start gap-2 text-base font-normal leading-snug">
              <span aria-hidden="true" className="mt-[0.45rem] size-2.5 shrink-0 rounded-full bg-[#ffd54a] shadow-[0_0_6px_#ffd54a]" />{t}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 px-1 text-game-ink-dim">Os tópicos desta aula ainda não foram publicados.</p>
      )}
      <div className="mt-3 flex items-center justify-center gap-4">
        <button type="button" data-testid="cronograma-anterior" aria-label="Aula anterior" disabled={i === 0} onClick={() => go(i - 1)}
          className="game-press block w-16 shrink-0 disabled:opacity-30 focus-visible:outline-3 focus-visible:outline-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ui/seta-esq-v1.webp" alt="" draggable={false} className="block w-full" />
        </button>
        <p className="min-w-24 text-center text-sm text-game-ink-dim">Aula {i + 1} de {aulas.length}</p>
        <button type="button" data-testid="cronograma-proxima" aria-label="Próxima aula" disabled={i === aulas.length - 1} onClick={() => go(i + 1)}
          className="game-press block w-16 shrink-0 disabled:opacity-30 focus-visible:outline-3 focus-visible:outline-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ui/seta-dir-v1.webp" alt="" draggable={false} className="block w-full" />
        </button>
      </div>
    </section>
  );
}

/** "O que aprendi": a aula de hoje para marcar (Minha aula) e o Cronograma da turma. */
export function LearnedScreen({ home, onNotice, onError, onRefresh, onOpenParents }: {
  home: KidsHomeData; onOpenParents: () => void; onNotice: (m: string) => void; onError: (m: string) => void; onRefresh: () => void;
}) {
  const [chosen, setChosen] = useState<'aula' | 'cronograma' | null>(null);
  const tab = chosen ?? (home.lesson ? 'aula' : 'cronograma');
  const done = (m: string) => { onNotice(m); onRefresh(); };
  return (
    <div className="space-y-4" data-testid="learned-screen">
      <Faixa>O que aprendi</Faixa>
      <div role="group" aria-label="O que ver" className="flex gap-2">
        {([['aula', 'Minha aula'], ['cronograma', 'Cronograma']] as const).map(([k, label]) => (
          <button key={k} type="button" data-testid={`learned-tab-${k}`} aria-pressed={tab === k} onClick={() => setChosen(k)} className="game-press relative focus-visible:outline-3 focus-visible:outline-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/ui/botao-${tab === k ? 'amarelo' : 'roxo'}.webp`} alt="" draggable={false} className="h-12 w-auto" />
            <span className={`absolute inset-0 grid place-items-center px-3 text-lg font-bold ${tab === k ? 'text-[#3a2300]' : 'text-white [text-shadow:0_2px_0_rgb(10_10_60/0.6)]'}`}>{label}</span>
          </button>
        ))}
      </div>
      {tab === 'cronograma' ? <Cronograma home={home} /> : home.lesson ? (
        <LessonCard key={home.lesson.reportId + String(home.lesson.done)} lesson={home.lesson} onDone={done} onError={onError} />
      ) : (
        <Card as="div"><p className="text-game-ink-dim">Seu professor ainda não registrou nada novo. Quando ele registrar, esta aba mostra a aula para você marcar.</p></Card>
      )}
      <Button variant="secondary" className="w-full" onClick={onOpenParents} data-testid="learned-parents">👪 Área dos pais</Button>
    </div>
  );
}

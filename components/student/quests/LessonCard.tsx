'use client';

import React, { useState } from 'react';
import { kidsCall, type KidsHomeData } from '../kids-api';
import { POINTS_PER_LESSON_TOPIC } from '@/lib/lesson-points';
import { OptionTile } from './OptionTile';

export function LessonCard({ lesson, onDone, onError }: {
  lesson: NonNullable<KidsHomeData['lesson']>; onDone: (msg: string) => void; onError: (m: string) => void;
}) {
  const [checked, setChecked] = useState<number[]>([]);
  const [sending, setSending] = useState(false);
  const day = lesson.day.split('-').reverse().join('/');
  const send = async () => {
    setSending(true); onError('');
    try {
      const r = await kidsCall('/api/kids/lesson', 'POST', { reportId: lesson.reportId, checked });
      onDone(r.pointsAwarded ? `Muito bem! +${r.pointsAwarded} pontos!` : 'Obrigado por contar!');
    } catch (e) { onError(e instanceof Error ? e.message : 'Erro.'); } finally { setSending(false); }
  };
  return (
    <section data-testid="quest-lesson" aria-label={`Aula de ${day}`}
      className="rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-3 shadow-[0_0_18px_rgb(124_77_255/0.45)]">
      <h2 className="rounded-2xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 text-center font-[family-name:var(--font-game-title)] text-lg italic leading-tight text-[#3b2200] shadow-[0_3px_0_#b36b00]">{lesson.title || `Aula de ${day}`}</h2>
      {lesson.done ? (
        <>
          <p className="mt-3 px-1 text-game-ink-dim">Pronto! Você já contou{lesson.pointsAwarded ? ` e ganhou ${lesson.pointsAwarded} pontos` : ''}.</p>
          <ul className="mt-2 space-y-2">
            {lesson.topics.map((t, i) => (
              <li key={i} className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-2 font-bold leading-tight ${lesson.checked.includes(i) ? 'border-[#8fd0ff] bg-gradient-to-b from-[#3fa2ff] to-[#1d58df] text-white' : 'border-[#4a3a9a] bg-[#241b66] text-game-ink-dim'}`}>
                <span className="min-w-0 flex-1">{t}</span>
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-[#4a2ab0] bg-white text-lg leading-none text-[#12994a]">{lesson.checked.includes(i) ? '✔' : ''}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="mt-3 px-1 text-sm text-game-ink-dim">Marque o que você lembra. Vale {POINTS_PER_LESSON_TOPIC} pontos cada. Depois de salvar, não muda.</p>
          <div className="mt-3 space-y-2">
            {lesson.topics.map((t, i) => (
              <OptionTile key={i} look="lesson" type="checkbox" checked={checked.includes(i)}
                onChange={() => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))}>{t}</OptionTile>
            ))}
          </div>
          <button type="button" onClick={send} disabled={sending} data-testid="lesson-save"
            className="game-press mt-4 w-full rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-2 text-lg font-bold text-[#3b2200] shadow-[0_3px_0_#b36b00] disabled:opacity-50">Salvar</button>
        </>
      )}
    </section>
  );
}

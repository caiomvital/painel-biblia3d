'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/game';
import { BackArrow } from '@/components/ui/game/BackArrow';
import { Faixa } from './Faixa';
import { kidsCall } from '../kids-api';

type Course = { id: string; name: string; modules: { title: string; description: string | null; topics: string[] }[] };

/** O que será ensinado no curso, escrito pelo professor ou pela direção. */
export function SyllabusScreen({ onBack, onGained }: { onBack: () => void; onGained?: () => void }) {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const t = setTimeout(async () => {
      try { setCourses((await kidsCall('/api/kids/syllabus')).courses); }
      catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar.'); }
      // os pais ganham pontos para o aluno: na 1ª vez e, depois, a cada meia hora (o servidor decide)
      fetch('/api/kids/parents-view', { method: 'POST' }).then((r) => r.json()).then((r) => { if (r?.awarded) onGained?.(); }).catch(() => {});
    }, 0);
    return () => clearTimeout(t);
    // só ao abrir a tela: o aviso de pontos não deve repetir o pedido quando o painel recarrega
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4" data-testid="syllabus-screen">
      <BackArrow onClick={onBack} />
      <Faixa>Conteúdo Programático</Faixa>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}
      {!courses && !error && <p role="status" className="py-8 text-center text-game-ink-dim">Carregando…</p>}
      {courses && courses.every((c) => c.modules.length === 0) && (
        <p className="py-8 text-center text-game-ink-dim">O conteúdo programático ainda não foi publicado. Volte em breve!</p>
      )}
      {courses?.filter((c) => c.modules.length > 0).map((c) => (
        <section key={c.id} aria-label={c.name}
          className="rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-3 shadow-[0_0_18px_rgb(124_77_255/0.45)]">
          <ol className="space-y-4">
            {c.modules.map((m, i) => (
              <li key={i}>
                <h2 className="rounded-2xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-3 py-1.5 text-center font-[family-name:var(--font-game-title)] text-lg italic leading-tight text-[#3b2200]">{i + 1}. {m.title}</h2>
                {m.topics.length > 0 && (
                  <ul className="mt-2 space-y-1.5 px-1">
                    {m.topics.map((t, j) => (
                      <li key={j} className="flex items-start gap-2 text-base font-normal leading-snug">
                        <span aria-hidden="true" className="mt-[0.45rem] size-2.5 shrink-0 rounded-full bg-[#ffd54a] shadow-[0_0_6px_#ffd54a]" />{t}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card } from '@/components/ui/game';
import { kidsCall } from '../kids-api';

type Course = { id: string; name: string; modules: { title: string; description: string | null; topics: string[] }[] };

/** Área dos pais: por enquanto, um botão para o Conteúdo Programático. */
export function ParentsScreen({ onBack, onOpenSyllabus }: { onBack: () => void; onOpenSyllabus: () => void }) {
  return (
    <div className="space-y-4" data-testid="parents-screen">
      <Button variant="ghost" onClick={onBack}>← Voltar</Button>
      <h1 className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide">Área dos pais</h1>
      <p className="text-game-ink-dim">Para quem cuida do aluno acompanhar o curso.</p>
      <Button size="lg" variant="primary" className="min-h-16 w-full text-xl" onClick={onOpenSyllabus} data-testid="parents-syllabus">📚 Conteúdo Programático</Button>
    </div>
  );
}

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
      <Button variant="ghost" onClick={onBack}>← Voltar</Button>
      <h1 className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide">Conteúdo Programático</h1>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}
      {!courses && !error && <p role="status" className="py-8 text-center text-game-ink-dim">Carregando…</p>}
      {courses && courses.every((c) => c.modules.length === 0) && (
        <p className="py-8 text-center text-game-ink-dim">O conteúdo programático ainda não foi publicado. Volte em breve!</p>
      )}
      {courses?.filter((c) => c.modules.length > 0).map((c) => (
        <section key={c.id} aria-label={c.name} className="space-y-3">
          <h2 className="text-xl font-bold">{c.name}</h2>
          <ol className="space-y-3">
            {c.modules.map((m, i) => (
              <li key={i}>
                <Card title={`${i + 1}. ${m.title}`}>
                  {m.description && <p className="mb-2 text-game-ink-dim">{m.description}</p>}
                  {m.topics.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5">{m.topics.map((t, j) => <li key={j}>{t}</li>)}</ul>
                  )}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

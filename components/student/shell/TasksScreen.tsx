'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card } from '@/components/ui/game';
import { BackArrow } from '@/components/ui/game/BackArrow';
import { Faixa } from './Faixa';
import { kidsCall } from '../kids-api';

type Status = 'TAKEN' | 'SUBMITTED' | 'APPROVED' | 'RETURNED' | null;
type Task = { id: string; title: string; description: string | null; minMinutes: number; rewardCoins: number; status: Status; secondsStudied: number; note: string | null };

const PING_EVERY_MS = 30_000;

function clock(seconds: number) {
  const m = Math.floor(seconds / 60), s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Cronômetro de uma tarefa. O tempo que vale é o do servidor: o navegador só avisa a cada 30 s, com a tela visível. */
function Studying({ task, onChange, onError }: { task: Task; onChange: () => void; onError: (m: string) => void }) {
  const [seconds, setSeconds] = useState(task.secondsStudied);
  const [busy, setBusy] = useState(false);
  const need = task.minMinutes * 60;
  const enough = seconds >= need;

  // o relógio na tela anda sozinho, só com a tela visível; o ping do servidor corrige a conta
  useEffect(() => {
    const tick = setInterval(() => { if (document.visibilityState === 'visible') setSeconds((v) => v + 1); }, 1000);
    const ping = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const r = await kidsCall('/api/kids/tasks', 'POST', { action: 'ping', taskId: task.id });
        if (typeof r.secondsStudied === 'number') setSeconds(r.secondsStudied);
      } catch { /* sem rede por um instante: o próximo aviso corrige */ }
    };
    const first = setTimeout(ping, 1500);
    const every = setInterval(ping, PING_EVERY_MS);
    return () => { clearInterval(tick); clearTimeout(first); clearInterval(every); };
  }, [task.id]);

  async function submit() {
    setBusy(true);
    try { await kidsCall('/api/kids/tasks', 'POST', { action: 'submit', taskId: task.id }); onChange(); }
    catch (e) { onError(e instanceof Error ? e.message : 'Não foi possível entregar.'); }
    setBusy(false);
  }

  const pct = Math.min(100, Math.round((seconds / need) * 100));
  return (
    <div className="mt-3 space-y-3" data-testid="task-studying">
      <p className="text-center font-[family-name:var(--font-game-title)] text-5xl tracking-wide" aria-live="off" data-testid="task-clock">{clock(Math.min(seconds, need))}</p>
      <div className="h-4 overflow-hidden rounded-full bg-black/40" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tempo de estudo">
        <div className="h-full rounded-full bg-game-success transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-center text-game-ink-dim">{enough ? 'Tempo completo! Pode entregar.' : `Faltam ${clock(need - seconds)} de estudo. Deixe esta tela aberta.`}</p>
      <Button variant="success" size="lg" className="w-full" disabled={!enough || busy} onClick={submit} data-testid="task-submit">Entregar tarefa</Button>
    </div>
  );
}

/** Tarefas de estudo: pegar, estudar com cronômetro, entregar e esperar a equipe aprovar. */
export function TasksScreen({ onBack, onRefresh }: { onBack: () => void; onRefresh: () => void }) {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setTasks((await kidsCall('/api/kids/tasks')).tasks); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar.'); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function take(id: string) {
    try { await kidsCall('/api/kids/tasks', 'POST', { action: 'take', taskId: id }); await load(); setOpen(id); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível pegar.'); }
  }

  return (
    <div className="space-y-4" data-testid="tasks-screen">
      <BackArrow onClick={onBack} />
      <Faixa>Tarefas</Faixa>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}
      {!tasks && !error && <p role="status" className="py-8 text-center text-game-ink-dim">Carregando…</p>}
      {tasks && tasks.length === 0 && <p className="py-8 text-center text-game-ink-dim">Ainda não tem tarefa para você. Volte em breve!</p>}
      {tasks?.map((t) => {
        const studying = t.status === 'TAKEN' || t.status === 'RETURNED';
        return (
          <Card key={t.id} as="article" tone={t.status === 'APPROVED' ? 'success' : studying ? 'highlight' : 'default'} data-testid="task-card">
            <h3 className="break-words text-lg font-bold">{t.title}</h3>
            {t.description && <p className="mt-1 break-words text-game-ink-dim">{t.description}</p>}
            <p className="mt-2 font-semibold">⏱️ {t.minMinutes} minutos · 🪙 {t.rewardCoins} fichas</p>
            {t.status === 'RETURNED' && (
              <p className="mt-2 rounded-game border-2 border-game-line p-2 font-semibold" data-testid="task-returned">
                A equipe pediu mais um pouco de estudo.{t.note ? ` "${t.note}"` : ''}
              </p>
            )}
            {t.status === null && <Button variant="primary" className="mt-3 w-full" onClick={() => take(t.id)} data-testid="task-take">Pegar tarefa</Button>}
            {studying && open !== t.id && <Button variant="primary" className="mt-3 w-full" onClick={() => setOpen(t.id)} data-testid="task-continue">{t.secondsStudied > 0 ? 'Continuar estudando' : 'Começar a estudar'}</Button>}
            {studying && open === t.id && <Studying task={t} onChange={() => { setOpen(null); void load(); onRefresh(); }} onError={setError} />}
            {t.status === 'SUBMITTED' && <p className="mt-3 text-center font-bold" data-testid="task-waiting">✅ Entregue! Esperando a equipe ver.</p>}
            {t.status === 'APPROVED' && <p className="mt-3 text-center font-bold" data-testid="task-done">🎉 Feita! Você ganhou {t.rewardCoins} fichas.</p>}
          </Card>
        );
      })}
    </div>
  );
}

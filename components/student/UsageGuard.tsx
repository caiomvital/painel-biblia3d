'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, Mascot } from '@/components/ui/game';

type Status = { blocked?: boolean; warn?: boolean; remainingSeconds?: number; message?: string; exempt?: boolean };

/**
 * Limite de uso do aluno: avisa o navegador a cada minuto (só com a tela visível), mostra o aviso quando faltam
 * 30 minutos e fecha o painel quando o tempo do dia acaba ou passa das 21h. A regra vale no servidor (lib/usage-limit.ts).
 */
export function UsageGuard({ onLogout }: { onLogout: () => void }) {
  const [status, setStatus] = useState<Status>({});
  const [dismissed, setDismissed] = useState(false);
  const lastWarnMinute = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    async function ping() {
      if (document.visibilityState !== 'visible') return;
      try {
        const r = await fetch('/api/kids/usage', { method: 'POST' });
        if (!r.ok) return;
        const data: Status = await r.json();
        if (stopped) return;
        setStatus(data);
        // um novo aviso a cada 10 minutos que passam
        const minutes = Math.ceil((data.remainingSeconds ?? 0) / 60);
        const bucket = minutes <= 5 ? 5 : Math.ceil(minutes / 10) * 10;
        if (data.warn && lastWarnMinute.current !== bucket) { lastWarnMinute.current = bucket; setDismissed(false); }
      } catch { /* sem internet: tenta no próximo minuto */ }
    }
    void ping();
    const t = setInterval(() => { void ping(); }, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') void ping(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stopped = true; clearInterval(t); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  if (status.blocked) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-game-bg px-4 font-[family-name:var(--font-game-body)] text-lg text-game-ink" data-testid="usage-blocked">
        <main className="flex max-w-md flex-col items-center gap-4 text-center">
          <Mascot size={7.5} />
          <h1 className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide">Hora de descansar!</h1>
          <p className="text-game-ink-dim">{status.message}</p>
          <Button onClick={onLogout}>Sair</Button>
        </main>
      </div>
    );
  }

  if (status.warn && !dismissed) {
    return (
      <div className="fixed inset-x-0 top-3 z-[90] flex justify-center px-3" data-testid="usage-warning" role="status">
        <Card as="div" tone="highlight" className="flex w-full max-w-md items-center justify-between gap-3 !py-3">
          <span className="font-semibold">{status.message}</span>
          <button type="button" className="rounded-game px-3 py-1 font-bold underline" onClick={() => setDismissed(true)}>OK</button>
        </Card>
      </div>
    );
  }
  return null;
}

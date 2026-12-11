'use client';

import { STUDENT_MESSAGES_ENABLED } from '@/lib/student-messages-flag';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { panelApi } from '@/components/layout/panel-ui';
import { Button } from '@/components/ui/game';

type Message = { id: string; text: string; authorName: string; createdAt: string; editedAt: string; readAt: string | null };

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit' });

/** Recados do professor: busca ao entrar, ao voltar para a aba e a cada minuto. */
export function useTeacherMessages() {
  const [messages, setMessages] = useState<Message[]>([]);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    if (!STUDENT_MESSAGES_ENABLED) return;
    try {
      const d = await panelApi<{ messages: Message[] }>('/api/kids/messages');
      if (alive.current) setMessages(d.messages);
    } catch { /* sem rede: tenta de novo no próximo ciclo */ }
  }, []);
  useEffect(() => {
    alive.current = true;
    const refresh = () => { if (!document.hidden) void reload(); };
    const first = setTimeout(refresh, 0);
    const interval = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => { alive.current = false; clearTimeout(first); clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [reload]);

  const ok = useCallback(async (m: Message) => {
    await panelApi('/api/kids/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: m.id, editedAt: m.editedAt }) });
    await reload();
  }, [reload]);

  return { messages, ok };
}

/** Recado novo por cima da tela. Um de cada vez, do mais antigo para o mais novo; só sai com o OK. */
export function TeacherMessagePopup({ messages, onOk }: { messages: Message[]; onOk: (m: Message) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const unread = messages.filter((m) => !m.readAt);
  const current = unread[unread.length - 1];
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('button')?.focus(); }, [current?.id]);
  if (!current) return null;

  async function confirm() {
    setBusy(true); setError('');
    try { await onOk(current); }
    catch { setError('Não deu para confirmar. Veja a internet e toque de novo.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/80 p-4">
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby="teacher-message-title" data-testid="teacher-message-popup"
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 rounded-game border-2 border-game-primary bg-game-surface p-5 text-center text-game-ink shadow-2xl">
        <p aria-hidden="true" className="text-5xl">✉️</p>
        <h2 id="teacher-message-title" className="font-[family-name:var(--font-game-title)] text-2xl">Recado de {current.authorName}</h2>
        <p className="overflow-y-auto whitespace-pre-line break-words text-lg font-semibold">{current.text}</p>
        {unread.length > 1 && <p className="text-sm text-game-ink-dim">Mais {unread.length - 1} depois deste.</p>}
        {error && <p role="alert" className="text-sm font-semibold text-game-danger">{error}</p>}
        <Button onClick={confirm} disabled={busy} data-testid="teacher-message-ok">OK</Button>
      </div>
    </div>
  );
}

/** Recados guardados, dentro de Avisos. */
export function TeacherMessageList({ messages }: { messages: Message[] }) {
  if (messages.length === 0) return null;
  return (
    <section data-testid="teacher-message-list" className="mb-4 space-y-3">
      <h3 className="font-bold text-amber-200">Recados do professor</h3>
      {messages.map((m) => (
        <article key={m.id} className="rounded-xl border border-slate-700 p-3">
          <p className="whitespace-pre-line break-words">{m.text}</p>
          <p className="mt-1 text-xs text-slate-400">{m.authorName} · {day(m.createdAt)}</p>
        </article>
      ))}
    </section>
  );
}

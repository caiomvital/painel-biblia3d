"use client";

import { useCallback, useEffect, useState } from "react";
import { panelApi } from "@/components/layout/panel-ui";
import { MessageForm, type Recipient } from "./MessageForm";

type Sent = { id: string; text: string; authorName: string; studentName: string; createdAt: string; readAt: string | null };
type Data = { messages: Sent[]; students: Recipient[] };

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const small = "rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100 hover:bg-slate-800";

/** Recados para alunos: escrever, acompanhar quem já leu, editar e remover. Serve ao professor e à direção. */
export function MessagesPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Sent | null>(null);

  const load = useCallback(async () => {
    try { setData(await panelApi<Data>("/api/student-messages")); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function remove(m: Sent) {
    if (!window.confirm(`Remover o recado para ${m.studentName}? Ele some também para o aluno.`)) return;
    try { await panelApi(`/api/student-messages?id=${encodeURIComponent(m.id)}`, { method: "DELETE" }); await load(); }
    catch (e) { setError((e as Error).message); }
  }

  const saved = () => { setCreating(false); setEditing(null); void load(); };

  return (
    <section data-testid="messages-panel" className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-white">Recados para alunos</h3>
          <p className="text-sm text-slate-400">O aluno vê o recado ao entrar, toca em OK e ele fica guardado em Avisos.</p>
        </div>
        <button type="button" disabled={!data?.students.length} onClick={() => setCreating(true)} data-testid="message-new" className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">Novo recado</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {!data && !error && <p role="status" className="text-sm text-slate-400">Carregando…</p>}
      {data && data.students.length === 0 && <p className="text-sm text-amber-200">Nenhum aluno nas suas turmas ainda. Peça à direção para colocar os alunos na turma.</p>}
      {data && data.messages.length === 0 && data.students.length > 0 && <p className="py-4 text-center text-sm text-slate-400">Nenhum recado enviado ainda.</p>}
      <ul className="space-y-2">
        {data?.messages.map((m) => (
          <li key={m.id} data-testid="message-sent" className="space-y-2 rounded-xl border border-slate-800 p-3 text-sm text-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-white">{m.studentName}</p>
              {m.readAt
                ? <span className="text-xs font-semibold text-emerald-300">Lido em {when(m.readAt)}</span>
                : <span className="text-xs font-semibold text-amber-300">Ainda não leu</span>}
            </div>
            <p className="whitespace-pre-line break-words">{m.text}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-400">{m.authorName} · {when(m.createdAt)}</p>
              <div className="flex gap-2">
                <button type="button" className={small} onClick={() => setEditing(m)} data-testid="message-edit">Editar</button>
                <button type="button" className={small} onClick={() => remove(m)} data-testid="message-remove">Remover</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {creating && data && <MessageForm students={data.students} onClose={() => setCreating(false)} onSaved={saved} />}
      {editing && <MessageForm messageId={editing.id} studentName={editing.studentName} initialText={editing.text} onClose={() => setEditing(null)} onSaved={saved} />}
    </section>
  );
}

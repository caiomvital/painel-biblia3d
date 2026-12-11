"use client";

import { STUDENT_MESSAGES_ENABLED } from "@/lib/student-messages-flag";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageForm } from "@/components/messages/MessageForm";

type Item = { key: string; kind: "SITE" | "APP" | "JOGO"; title: string; authorName: string; studentId: string | null; sentBy: string; createdAt: string; href: string; cover: string | null; status?: string };

const KIND: Record<string, string> = { SITE: "Site", APP: "App", JOGO: "Jogo" };
const STATUS: Record<string, string> = { PENDING: "Aguardando aprovação", REJECTED: "Recusado" };
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Trabalhos enviados pelo /enviar e pelo painel: busca por aluno ou título. Serve ao professor e à direção. */
export function SubmissionsList() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [messageTo, setMessageTo] = useState<Item | null>(null);
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/teacher/submissions${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`, { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Não foi possível carregar.");
        setItems(d.items); setError("");
      } catch (e: any) { setError(e.message); }
    }, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <section data-testid="submissions" className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-white">Trabalhos enviados{items ? ` (${items.length})` : ""}</h3>
        <Link href="/enviar" className="rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100 hover:bg-slate-800">Enviar novo</Link>
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por aluno ou título" aria-label="Buscar trabalhos enviados" className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {sentTo && <p role="status" className="text-sm text-emerald-300">Recado enviado para {sentTo}.</p>}
      {items && items.length === 0 && <p className="py-4 text-center text-sm text-slate-400">{q ? "Nada encontrado para essa busca." : "Nenhum trabalho enviado ainda."}</p>}
      <ul className="space-y-2">
        {(items ?? []).map((i) => (
          <li key={i.key} className="flex items-center gap-3 rounded-xl border border-slate-800 p-2 text-sm text-slate-200">
            {i.cover
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={i.cover} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg object-cover" />
              : <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-lg bg-slate-800 text-2xl">{i.kind === "JOGO" ? "🎮" : i.kind === "APP" ? "📱" : "🌐"}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-white">{i.title}</p>
              <p className="truncate text-xs text-slate-400">{KIND[i.kind]} · {i.authorName}{i.sentBy ? ` · enviado por ${i.sentBy}` : ""} · {when(i.createdAt)}</p>
              {i.status && STATUS[i.status] && <p className="text-xs text-amber-300">{STATUS[i.status]}</p>}
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <a href={i.href} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-600 px-3 py-1.5 text-center text-sm font-semibold text-slate-100 hover:bg-slate-800">Abrir</a>
              {STUDENT_MESSAGES_ENABLED && i.studentId && <button type="button" onClick={() => { setSentTo(""); setMessageTo(i); }} data-testid="submission-message" className="rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-semibold text-slate-100 hover:bg-slate-800">Recado</button>}
            </div>
          </li>
        ))}
      </ul>
      {STUDENT_MESSAGES_ENABLED && messageTo?.studentId && <MessageForm studentId={messageTo.studentId} studentName={messageTo.authorName} onClose={() => setMessageTo(null)} onSaved={() => { setSentTo(messageTo.authorName); setMessageTo(null); }} />}
    </section>
  );
}

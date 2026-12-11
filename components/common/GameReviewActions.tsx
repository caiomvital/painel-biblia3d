"use client";

import { useState } from "react";

/** Aprovar ou rejeitar o jogo direto da tela de revisão (só a direção). */
export function GameReviewActions({ id, status }: { id: string; status: "PENDING" | "APPROVED" | "REJECTED" }) {
  const [current, setCurrent] = useState(status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = async (next: "APPROVED" | "REJECTED") => {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/director/kids/games", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: next }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Não foi possível salvar.");
      setCurrent(next);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  const btn = "min-h-11 rounded-xl border border-white/30 px-5 text-sm font-bold text-white disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" data-testid="review-actions">
      <button type="button" disabled={busy || current === "APPROVED"} onClick={() => set("APPROVED")} data-testid="review-approve" className={btn}>Aprovar</button>
      <button type="button" disabled={busy || current === "REJECTED"} onClick={() => set("REJECTED")} data-testid="review-reject" className={btn}>Rejeitar</button>
      <span role="status" data-testid="review-status" className="text-sm text-white/80">{current === "APPROVED" ? "Aprovado" : current === "REJECTED" ? "Rejeitado" : "Aguardando revisão"}</span>
      {error && <p role="alert" className="w-full text-center text-sm text-red-300">{error}</p>}
    </div>
  );
}

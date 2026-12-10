"use client";

import { useCallback, useEffect, useState } from "react";
import { api, buttonClass, dangerClass, fieldClass, primaryClass } from "./director-ui";

type Item = {
  id: string; kind: "error" | "move" | "similar"; name: string; phone: string; className: string; teacher: string; reason: string;
  classId: string | null; suggestedClassId: string | null; options: { id: string; name: string }[];
  existing: { name: string; phoneEnd: string; classes: string[] } | null;
};
type ClassOpt = { id: string; name: string; teacher: string };
type Edit = { name: string; phone: string; classId: string };

const kindLabel: Record<Item["kind"], string> = { error: "Não foi possível cadastrar", move: "Já existe em outra turma", similar: "Nome igual, outro telefone" };

/** "Não cadastrados": linhas da planilha que não entraram. A direção corrige e cadastra, move o aluno de turma ou descarta. */
export function PendingStudents({ version, onChanged }: { version: number; onChanged: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await api("/api/director/students/pending");
      setItems(r.items); setClasses(r.classes);
      setEdits((cur) => {
        const next: Record<string, Edit> = {};
        for (const i of r.items as Item[]) next[i.id] = cur[i.id] ?? { name: i.name, phone: i.phone, classId: i.suggestedClassId ?? i.classId ?? "" };
        return next;
      });
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load, version]);

  const act = async (i: Item, action: "register" | "move" | "discard") => {
    const e = edits[i.id];
    setBusy(i.id); setError(""); setMsg("");
    try {
      await api("/api/director/students/pending", "POST", { id: i.id, action, classId: e?.classId || undefined, name: e?.name, phone: e?.phone });
      setMsg(action === "discard" ? `${i.name}: descartado.` : action === "move" ? `${i.name}: movido de turma.` : `${i.name}: cadastrado.`);
      await load(); onChanged();
    } catch (err) { setError((err as Error).message); }
    setBusy("");
  };

  // com um clique: aplica a sugestão de turma (e move quem já existe) em todas as linhas que têm uma resposta clara
  const ready = items.filter((i) => (i.kind === "error" && i.suggestedClassId) || (i.kind === "move" && i.classId));
  const applyAll = async () => {
    if (!window.confirm(`Aplicar a sugestão em ${ready.length} ${ready.length === 1 ? "aluno" : "alunos"}? Cadastra os que têm turma sugerida e move os que já existem para a turma da planilha.`)) return;
    setBusy("all"); setError(""); setMsg("");
    let ok = 0; let fail = 0;
    for (const i of ready) {
      try { await api("/api/director/students/pending", "POST", { id: i.id, action: i.kind === "move" ? "move" : "register", classId: i.suggestedClassId ?? i.classId }); ok++; } catch { fail++; }
    }
    setMsg(`${ok} resolvidos${fail ? `, ${fail} não deram certo (veja a lista)` : ""}.`);
    await load(); onChanged(); setBusy("");
  };

  if (!items.length && !msg && !error) return null;
  const set = (id: string, patch: Partial<Edit>) => setEdits((cur) => ({ ...cur, [id]: { ...cur[id], ...patch } }));

  return (
    <section className="space-y-3 rounded-2xl border border-sky-500/40 bg-sky-500/5 p-4" data-testid="pending-students">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-white">Não cadastrados ({items.length})</h3>
          <p className="text-xs text-slate-300">Linhas da planilha que não entraram. Confira, corrija e cadastre — ou descarte. Nada aqui foi cadastrado ainda.</p>
        </div>
        {ready.length > 1 && <button className={primaryClass} disabled={!!busy} onClick={() => void applyAll()} data-testid="pending-apply-all">Aplicar sugestões ({ready.length})</button>}
      </div>
      {msg && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-100">{msg}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-sm text-rose-200">{error}</p>}
      <ul className="space-y-2">
        {items.map((i) => {
          const e = edits[i.id] ?? { name: i.name, phone: i.phone, classId: "" };
          const target = classes.find((c) => c.id === e.classId);
          return (
            <li key={i.id} className="space-y-2 rounded-xl border border-slate-700 bg-slate-950/50 p-3" data-testid="pending-row">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong className="text-sm text-white">{i.name}</strong>
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-xs font-semibold text-sky-200">{kindLabel[i.kind]}</span>
              </div>
              <p className="text-xs text-slate-300">{i.reason}</p>
              {i.kind === "similar" && i.existing && <p className="text-xs text-slate-400">Já cadastrado: <strong>{i.existing.name}</strong> (telefone final {i.existing.phoneEnd || "—"}), turma {i.existing.classes.join(", ") || "sem turma"}.</p>}
              {i.kind === "move" && i.existing && <p className="text-xs text-slate-400">Hoje: turma {i.existing.classes.join(", ") || "nenhuma"}. A planilha pede: <strong>{i.className}</strong>.</p>}
              {i.kind === "error" && i.suggestedClassId && classes.find((c) => c.id === i.suggestedClassId)?.name.trim().toLowerCase() !== i.className.trim().toLowerCase() && <p className="text-xs text-amber-200">Você quis dizer <strong>{classes.find((c) => c.id === i.suggestedClassId)?.name}</strong>? (planilha: &quot;{i.className}&quot;)</p>}
              {i.kind === "error" && !i.suggestedClassId && i.options.length > 0 && <p className="text-xs text-amber-200">Turmas parecidas: {i.options.map((o) => o.name).join(" · ")}</p>}
              <div className="grid gap-2 sm:grid-cols-3">
                {i.kind !== "move" && (
                  <>
                    <label className="text-xs text-slate-300">Nome<input className={fieldClass} value={e.name} onChange={(ev) => set(i.id, { name: ev.target.value })} /></label>
                    <label className="text-xs text-slate-300">Telefone do responsável<input className={fieldClass} inputMode="numeric" value={e.phone} onChange={(ev) => set(i.id, { phone: ev.target.value })} /></label>
                  </>
                )}
                <label className={`text-xs text-slate-300 ${i.kind === "move" ? "sm:col-span-3" : ""}`}>Turma
                  <select className={fieldClass} value={e.classId} onChange={(ev) => set(i.id, { classId: ev.target.value })} data-testid="pending-class">
                    <option value="">Escolha a turma…</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}{c.teacher ? ` — ${c.teacher}` : ""}</option>)}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {i.kind === "move"
                  ? <button className={primaryClass} disabled={!!busy || !e.classId} onClick={() => void act(i, "move")} data-testid="pending-move">{busy === i.id ? "Movendo…" : `Mover para ${target?.name ?? "a turma escolhida"}`}</button>
                  : <button className={primaryClass} disabled={!!busy || !e.classId} onClick={() => void act(i, "register")} data-testid="pending-register">{busy === i.id ? "Cadastrando…" : i.kind === "similar" ? "É outra criança: cadastrar" : "Cadastrar"}</button>}
                <button className={i.kind === "move" ? buttonClass : dangerClass} disabled={!!busy} onClick={() => void act(i, "discard")} data-testid="pending-discard">{i.kind === "move" ? "Manter onde está" : i.kind === "similar" ? "É a mesma criança: descartar" : "Descartar"}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

"use client";
import { useState, type FormEvent } from "react";

const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white";
const button = "rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";

/** O professor cadastra o aluno numa turma dele; a criança já pode entrar. */
export function TeacherNewStudent({ classes }: { classes: { id: string; name: string }[] }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [classId, setClassId] = useState(classes.length === 1 ? classes[0].id : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/teacher/students", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, classId }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não foi possível salvar.");
      setNotice(`${json.student.name} foi cadastrado e já pode entrar.`);
      setName(""); setPhone("");
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4" data-testid="teacher-new-student">
      <form onSubmit={save} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs text-slate-400">A criança já pode entrar depois do cadastro. O login é o telefone do responsável e a primeira senha é &quot;tecnologia&quot;.</p>
        <label className="block text-sm text-slate-300">Nome do aluno
          <input className={field} required value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label className="block text-sm text-slate-300">Telefone do responsável (com DDD)
          <input className={field} required type="tel" placeholder="81 99999-9999" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" /></label>
        <label className="block text-sm text-slate-300">Turma
          <select className={field} required value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">Escolha a turma</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-sm text-rose-300">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300">{notice}</p>}
        <button className={`${button} w-full`} disabled={busy || classes.length === 0}>{busy ? "Salvando…" : "Cadastrar aluno"}</button>
      </form>
    </section>
  );
}

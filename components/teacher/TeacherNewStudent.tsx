"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Pending = { id: string; name: string; className: string };
const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white";
const button = "rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";

async function call(init?: RequestInit) {
  const res = await fetch("/api/teacher/students", { cache: "no-store", ...init });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Não foi possível salvar.");
  return json;
}

/** O professor cadastra; a direção libera o acesso (aba Crianças). */
export function TeacherNewStudent({ classes }: { classes: { id: string; name: string }[] }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [classId, setClassId] = useState(classes.length === 1 ? classes[0].id : "");
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    try { setPending((await call()).pending); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { student } = await call({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, phone, classId }) });
      setNotice(`${student.name} foi cadastrado. Agora falta a direção liberar o acesso.`);
      setName(""); setPhone("");
      await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4" data-testid="teacher-new-student">
      <form onSubmit={save} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4">
        <p className="text-xs text-slate-400">A criança só entra depois que a direção liberar. O login é o telefone do responsável e a primeira senha é &quot;tecnologia&quot;.</p>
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
      {pending.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-500/30 bg-white/5 p-4">
          <h3 className="font-semibold text-white">Aguardando a direção ({pending.length})</h3>
          <ul className="space-y-1 text-sm text-slate-200">
            {pending.map((s) => <li key={s.id}>{s.name} <span className="text-slate-400">· {s.className}</span></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

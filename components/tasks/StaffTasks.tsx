'use client';

import React, { useCallback, useEffect, useState } from 'react';

type Pending = { id: string; studentName: string; minutes: number };
type Task = {
  id: string; title: string; description: string | null; minMinutes: number; rewardCoins: number; active: boolean; className: string;
  counts: { studying: number; waiting: number; done: number }; pending: Pending[];
};
type ClassOpt = { id: string; name: string };

const card = 'rounded-2xl border border-white/10 bg-white/5 p-4';
const field = 'w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-white';
const btn = 'rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/10 disabled:opacity-50';
const btnMain = 'rounded-lg border border-amber-400 bg-amber-500/25 px-4 py-2 text-sm font-bold hover:bg-amber-500/40 disabled:opacity-50';

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Algo deu errado. Tente de novo.');
  return json;
}

/** Tarefas de estudo: a equipe cria, a criança estuda com cronômetro e entrega, e aqui a equipe aprova ou devolve. */
export function StaffTasks({ director = false }: { director?: boolean }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [returning, setReturning] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [form, setForm] = useState({ title: '', description: '', minMinutes: '15', rewardCoins: '20', classId: '' });

  const load = useCallback(async () => {
    try {
      const r = await call('/api/staff/tasks', 'GET');
      setTasks(r.tasks); setClasses(r.classes); setErr('');
    } catch (e) { setErr((e as Error).message); }
    setLoaded(true);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try {
      await call('/api/staff/tasks', 'POST', {
        title: form.title, description: form.description, minMinutes: Number(form.minMinutes), rewardCoins: Number(form.rewardCoins), classId: form.classId || null,
      });
      setForm({ ...form, title: '', description: '' });
      setMsg('Tarefa criada! Os alunos já podem pegar.');
      await load();
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  }

  async function review(submissionId: string, action: 'approve' | 'return') {
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await call('/api/staff/tasks/review', 'POST', { submissionId, action, note: action === 'return' ? note : undefined });
      setReturning(null); setNote('');
      setMsg(action === 'approve' ? `Aprovada! ${r.coins} fichas foram para o aluno.` : 'Devolvida. O aluno pode estudar mais e entregar de novo.');
      await load();
    } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  }

  async function toggle(t: Task) {
    setBusy(true); setErr('');
    try { await call('/api/staff/tasks', 'PATCH', { taskId: t.id, active: !t.active }); await load(); } catch (e2) { setErr((e2 as Error).message); }
    setBusy(false);
  }

  const waiting = tasks.reduce((n, t) => n + t.counts.waiting, 0);

  return (
    <section className="space-y-4 text-white" data-testid="staff-tasks">
      <header>
        <h2 className="text-xl font-bold">📝 Tarefas de estudo</h2>
        <p className="text-sm text-white/60">Você cria a tarefa, o aluno estuda com cronômetro e entrega, e você aprova para ele ganhar as fichas.</p>
      </header>

      {err && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      {msg && <p role="status" className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-3 text-sm">{msg}</p>}

      <div className={card} data-testid="task-review">
        <h3 className="font-bold">Esperando você ver {waiting > 0 && <span className="ml-1 rounded-full bg-amber-500 px-2 py-0.5 text-xs text-black">{waiting}</span>}</h3>
        {waiting === 0 ? <p className="mt-2 text-sm text-white/60">Nenhuma entrega esperando.</p> : (
          <ul className="mt-2 space-y-2">
            {tasks.flatMap((t) => t.pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 p-3">
                <div className="min-w-0">
                  <p className="font-semibold">{p.studentName}</p>
                  <p className="break-words text-sm text-white/60">{t.title} · estudou {p.minutes} min · vale {t.rewardCoins} fichas</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className={btnMain} disabled={busy} onClick={() => review(p.id, 'approve')} data-testid="task-approve">✅ Aprovar</button>
                  <button type="button" className={btn} disabled={busy} onClick={() => { setReturning(returning === p.id ? null : p.id); setNote(''); }} data-testid="task-return">↩️ Devolver</button>
                </div>
                {returning === p.id && (
                  <div className="flex w-full flex-wrap gap-2">
                    <input className={field} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="O que falta? (opcional)" data-testid="task-return-note" />
                    <button type="button" className={btnMain} disabled={busy} onClick={() => review(p.id, 'return')} data-testid="task-return-confirm">Devolver para o aluno</button>
                  </div>
                )}
              </li>
            )))}
          </ul>
        )}
      </div>

      <form onSubmit={create} className={`${card} space-y-3`} data-testid="task-form">
        <h3 className="font-bold">Nova tarefa</h3>
        <label className="block text-sm">Título
          <input className={field} value={form.title} maxLength={80} required onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Ler Gênesis 1 e contar o que aprendeu" data-testid="task-title" />
        </label>
        <label className="block text-sm">O que o aluno deve fazer (opcional)
          <textarea className={field} rows={2} maxLength={600} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">Minutos de estudo
            <input className={field} type="number" min={5} max={180} value={form.minMinutes} onChange={(e) => setForm({ ...form, minMinutes: e.target.value })} data-testid="task-minutes" />
          </label>
          <label className="block text-sm">Fichas de prêmio
            <input className={field} type="number" min={1} max={500} value={form.rewardCoins} onChange={(e) => setForm({ ...form, rewardCoins: e.target.value })} data-testid="task-coins" />
          </label>
        </div>
        <label className="block text-sm">Para qual turma
          <select className={field} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} required={!director} data-testid="task-class">
            {director ? <option value="">Todas as turmas</option> : <option value="">Escolha a turma</option>}
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button type="submit" className={btnMain} disabled={busy} data-testid="task-create">Criar tarefa</button>
      </form>

      <div className={card} data-testid="task-list">
        <h3 className="font-bold">Minhas tarefas</h3>
        {!loaded ? <p className="mt-2 text-sm text-white/60">Carregando…</p> : tasks.length === 0 ? <p className="mt-2 text-sm text-white/60">Você ainda não criou tarefas.</p> : (
          <ul className="mt-2 space-y-2">
            {tasks.map((t) => (
              <li key={t.id} className={`rounded-xl border border-white/10 p-3 ${t.active ? '' : 'opacity-60'}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{t.title}</p>
                    <p className="text-sm text-white/60">{t.className} · {t.minMinutes} min · {t.rewardCoins} fichas</p>
                    <p className="text-sm text-white/60">Estudando: {t.counts.studying} · Esperando: {t.counts.waiting} · Feitas: {t.counts.done}</p>
                  </div>
                  <button type="button" className={btn} disabled={busy} onClick={() => toggle(t)}>{t.active ? 'Tirar do ar' : 'Colocar de volta'}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

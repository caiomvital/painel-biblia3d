"use client";
import { useState } from "react";

type Cls = { id: string; name: string; code?: string; daysOfWeek: string; scheduleTime: string; totalStudents: number; students: { id: string; name: string; guardianPhone: string; enrollmentStatus: string }[] };

const DAYS: [string, string][] = [["SEG", "Segunda"], ["TER", "Terça"], ["QUA", "Quarta"], ["QUI", "Quinta"], ["SEX", "Sexta"], ["SAB", "Sábado"], ["DOM", "Domingo"]];
const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const button = "rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";

function parse(c: Cls) {
  const m = /^(\d{2}:\d{2}) - (\d{2}:\d{2})$/.exec(c.scheduleTime);
  const day = DAYS.find(([k]) => c.daysOfWeek.split(",")[0].trim() === k)?.[0] ?? "SAB";
  return { day, start: m?.[1] ?? "", end: m?.[2] ?? "" };
}

function ClassRow({ c, onSaved }: { c: Cls; onSaved: () => void }) {
  const init = parse(c);
  const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name, "pt-BR");
  const active = c.students.filter((st) => st.enrollmentStatus === "ACTIVE").sort(byName);
  const inactive = c.students.filter((st) => st.enrollmentStatus === "DROPPED").sort(byName);
  const general = c.code === "B3D-ACAD";
  const [editing, setEditing] = useState("");
  const [eName, setEName] = useState("");
  const [ePhone, setEPhone] = useState("");
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState("");
  const mutate = async (body: Record<string, unknown>, done: string) => {
    setStudentBusy(true); setStudentError(""); setNotice("");
    try {
      const res = await fetch("/api/teacher/students", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não foi possível salvar.");
      setEditing(""); setNotice(done); onSaved();
    } catch (e: any) { setStudentError(e.message); } finally { setStudentBusy(false); }
  };
  const [day, setDay] = useState(init.day);
  const [start, setStart] = useState(init.start);
  const [end, setEnd] = useState(init.end);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const save = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/teacher/classes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classId: c.id, daysOfWeek: day, startTime: start, endTime: end }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Não foi possível salvar.");
      setNotice("Horário salvo."); onSaved();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };
  return (
    <article className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid={`class-schedule-${c.id}`}>
      <h3 className="font-semibold text-white">{c.name} <span className="text-sm font-normal text-slate-400">· {c.totalStudents} {c.totalStudents === 1 ? "aluno" : "alunos"}</span></h3>
      <details className="rounded-xl border border-white/10 bg-black/20 p-3" data-testid={`class-students-${c.id}`}>
        <summary className="cursor-pointer text-sm font-semibold text-slate-100">Ver alunos da turma ({active.length})</summary>
        {studentError && <p role="alert" className="mt-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-sm text-rose-300">{studentError}</p>}
        {general && <p className="mt-2 text-xs text-slate-400">Turma geral: para corrigir, desativar ou reativar um aluno, abra a turma do dia dele.</p>}
        {active.length === 0
          ? <p className="mt-2 text-sm text-slate-400">Nenhum aluno ativo nesta turma.</p>
          : <ol className="mt-2 space-y-2 text-sm text-slate-200">{active.map((st, n) => (
            <li key={st.id} data-testid="class-student" className="rounded-lg border border-white/5 p-2">
              {editing === st.id ? (
                <div className="space-y-2">
                  <label className="block text-xs text-slate-300">Nome<input className={field} value={eName} onChange={(e) => setEName(e.target.value)} data-testid="student-edit-name" /></label>
                  <label className="block text-xs text-slate-300">Telefone do responsável<input className={field} type="tel" value={ePhone} onChange={(e) => setEPhone(e.target.value)} data-testid="student-edit-phone" /></label>
                  <div className="flex gap-2">
                    <button type="button" className={button} disabled={studentBusy} onClick={() => mutate({ studentId: st.id, name: eName, phone: ePhone }, "Cadastro corrigido.")} data-testid="student-edit-save">Salvar</button>
                    <button type="button" className={button} onClick={() => setEditing("")}>Cancelar</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words"><span className="mr-1 text-xs text-slate-500">{n + 1}.</span>{st.name}</span>
                  {!general && <span className="flex gap-2">
                    <button type="button" className={button} onClick={() => { setEditing(st.id); setEName(st.name); setEPhone(st.guardianPhone); setStudentError(""); }} data-testid="student-edit">Editar</button>
                    <button type="button" className={button} disabled={studentBusy} data-testid="student-deactivate" onClick={() => { if (window.confirm(`Desativar ${st.name}? Ele sai da turma e não consegue mais entrar. Nada é apagado e você pode reativar depois.`)) void mutate({ studentId: st.id, active: false }, `${st.name} foi desativado.`); }}>Desativar</button>
                  </span>}
                </div>
              )}
            </li>))}</ol>}
        {!general && inactive.length > 0 && (
          <div className="mt-3 border-t border-white/10 pt-2" data-testid="class-inactive">
            <p className="text-xs font-semibold text-slate-400">Desativados ({inactive.length})</p>
            <ul className="mt-1 space-y-1 text-sm text-slate-300">{inactive.map((st) => (
              <li key={st.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words">{st.name}</span>
                <button type="button" className={button} disabled={studentBusy} data-testid="student-reactivate" onClick={() => void mutate({ studentId: st.id, active: true, classId: c.id }, `${st.name} voltou para a turma.`)}>Reativar na turma</button>
              </li>))}</ul>
          </div>
        )}
      </details>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-slate-300">Dia da aula
          <select className={field} value={day} onChange={(e) => setDay(e.target.value)}>{DAYS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <label className="text-xs text-slate-300">Início
          <input type="time" className={field} value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="text-xs text-slate-300">Fim
          <input type="time" className={field} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-sm text-rose-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300">{notice}</p>}
      <button type="button" className={button} disabled={busy || !start || !end} onClick={save}>{busy ? "Salvando…" : "Salvar horário"}</button>
    </article>
  );
}

/** Dias e horário das turmas do professor (o resto da turma é da direção). */
export function TeacherClasses({ classes, onSaved }: { classes: Cls[]; onSaved: () => void }) {
  return (
    <section className="space-y-3" data-testid="teacher-classes">
      <p className="text-xs text-slate-400">Ajuste o dia e o horário de cada turma. A direção também vê essa informação.</p>
      {classes.map((c) => <ClassRow key={`${c.id}-${c.daysOfWeek}-${c.scheduleTime}`} c={c} onSaved={onSaved} />)}
    </section>
  );
}

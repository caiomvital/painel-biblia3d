"use client";
import { useMemo, useState } from "react";
import { StudentProgress } from "@/components/student-progress/StudentProgress";

type Student = { id: string; name: string; guardianPhone: string; enrollmentStatus: string };
type Cls = { id: string; name: string; totalStudents: number; students: Student[] };

const field = "w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base text-white";

/** Alunos: lista simples por turma, com busca; tocar no nome abre os gráficos do aluno e o 📞 liga ao responsável. */
export function TeacherStudents({ classes }: { classes: Cls[] }) {
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState("");
  const current = classes.find((c) => c.id === classId) ?? classes[0];
  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("pt-BR");
    return (current?.students ?? [])
      .filter((s) => s.enrollmentStatus === "ACTIVE" && s.name.toLocaleLowerCase("pt-BR").includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [current, query]);

  if (openId) return <StudentProgress studentId={openId} onBack={() => setOpenId("")} />;

  return (
    <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="teacher-students">
      <h2 className="text-lg font-bold text-white">Alunos</h2>
      {classes.length > 1 && (
        <label className="block text-xs text-slate-300">Turma
          <select className={`${field} mt-1`} value={current?.id ?? ""} onChange={(e) => setClassId(e.target.value)}>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      <input className={field} type="search" placeholder="Buscar aluno pelo nome" aria-label="Buscar aluno pelo nome" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p className="text-xs text-slate-400">{list.length} {list.length === 1 ? "aluno" : "alunos"}</p>
      <ol className="space-y-2">
        {list.map((s) => {
          const digits = s.guardianPhone.replace(/\D/g, "");
          return (
            <li key={s.id} className="flex min-h-14 items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/50 px-3 py-2">
              <button type="button" onClick={() => setOpenId(s.id)} aria-label={`Ver progresso de ${s.name}`} data-testid="student-open" className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left"><span className="truncate text-base text-white">{s.name}</span><span aria-hidden="true" className="text-xs text-amber-300">gráficos →</span></button>
              {digits.length >= 10 && (
                <a href={`tel:+${digits.startsWith("55") ? digits : `55${digits}`}`} aria-label={`Ligar para o responsável de ${s.name}`}
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-3 text-lg">📞</a>
              )}
            </li>
          );
        })}
      </ol>
      {list.length === 0 && <p className="text-sm text-slate-400">{query ? "Nenhum aluno com esse nome." : "Nenhum aluno ativo nesta turma."}</p>}
    </section>
  );
}

"use client";
import { StaffTasks } from "@/components/tasks/StaffTasks";
import { STUDENT_MESSAGES_ENABLED } from "@/lib/student-messages-flag";
import { useCallback, useEffect, useState } from "react";
import type { TeacherDashboardData } from "@/lib/academic-service";
import { TeacherKids } from "./TeacherKids";
import { TeacherRollCall } from "./TeacherRollCall";
import { TeacherClasses } from "./TeacherClasses";
import { TeacherNewStudent } from "./TeacherNewStudent";
import { TeacherLive } from "./TeacherLive";
import { TeacherStudents } from "./TeacherStudents";
import { ClassCharts } from "@/components/class-progress/ClassCharts";
import { SyllabusManager } from "@/components/common/SyllabusManager";
import { AttitudesPanel } from "@/components/attitudes/AttitudesPanel";
import { ParentNoticesPanel } from "@/components/parents/ParentNoticesPanel";
import { MessagesPanel } from "@/components/messages/MessagesPanel";

/** Área do professor (v2): o dia a dia em dois botões grandes (Chamada e Aula de hoje); o resto fica em "Mais". */
const mainAreas = [
  { id: "Chamada", icon: "✅", hint: "Quem veio hoje" },
  { id: "Aula de hoje", icon: "📖", hint: "Registre os tópicos" },
  { id: "Alunos", icon: "🧒", hint: "Lista da turma" },
] as const;
const moreAreas = [
  { id: "Cadastrar aluno", icon: "🧒", hint: "Aluno novo" },
  { id: "Gráficos da turma", icon: "📊", hint: "Compare alunos e semanas" },
  { id: "Tarefas", icon: "📝", hint: "Tarefas de estudo" },
  { id: "Atitudes", icon: "⭐", hint: "Elogie ou chame atenção" },
  { id: "Avisos aos pais", icon: "👨‍👩‍👧", hint: "Avaliação e avisos" },
  { id: "Perguntas", icon: "❓", hint: "Desafio da semana" },
  { id: "Quiz ao vivo", icon: "🏆", hint: "Na sala de aula", soon: true },
  { id: "Jogos", icon: "🎮", hint: "Publique um jogo" },
  { id: "Turmas", icon: "🗓️", hint: "Dias e horários" },
  { id: "Conteúdo", icon: "📚", hint: "Conteúdo programático" },
] as const;
type Area = (typeof mainAreas)[number]["id"] | (typeof moreAreas)[number]["id"] | "Mais" | "Recados";
const isMore = (a: Area) => a === "Mais" || moreAreas.some((m) => m.id === a);

/** "Em breve" por cima de um botão desabilitado (a função ainda não existe). */
function SoonBadge({ small }: { small?: boolean }) {
  return (
    <span data-testid="em-breve" className={`pointer-events-none absolute z-10 rotate-6 rounded-full border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 font-extrabold uppercase tracking-wide text-amber-950 shadow ${small ? "right-1 top-1 px-2 py-0.5 text-[10px]" : "right-2 top-2 px-3 py-1 text-xs"}`}>
      Em breve
    </span>
  );
}

const button = "rounded-lg border border-white/15 px-3 py-2 hover:bg-white/10 disabled:opacity-50 text-sm";

export function TeacherView() {
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [area, setArea] = useState<Area>("Aula de hoje");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowMs] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/teacher/dashboard", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Erro de conexão.");
      setData(result);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro de conexão.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (!data)
    return (
      <div className="p-6" aria-live="polite">
        {loading ? (
          "Carregando painel do professor…"
        ) : (
          <>
            <p role="alert">{error}</p>
            <button className={button} onClick={load}>Tentar novamente</button>
          </>
        )}
      </div>
    );

  return (
    <section className="min-w-0 space-y-5 break-words p-4 text-white md:p-6">
      <header>
        <h1 className="text-2xl font-bold">Painel do Professor</h1>
        <p>{data.teacher?.name}</p>
        {data.classes.length > 0 && (
          <p className="mt-1 text-sm text-white/60">
            {data.classes.map((c) => `${c.name} (${c.totalStudents} ${c.totalStudents === 1 ? "aluno" : "alunos"})`).join(" · ")}
          </p>
        )}
      </header>

      <nav aria-label="Área do professor" className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {mainAreas.map((a) => (
            <div key={a.id} className="relative">
            <button
              aria-label={a.id}
              aria-current={area === a.id ? "page" : undefined}
              onClick={() => setArea(a.id)}
              className={`flex w-full min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition hover:bg-white/10 ${area === a.id ? "border-amber-500 bg-amber-500/20" : "border-white/15 bg-white/5"}`}
            >
              <span aria-hidden="true" className="text-4xl">{a.icon}</span>
              <span className="text-lg font-bold">{a.id}</span>
              <span className="text-xs text-white/60">{a.hint}</span>
            </button>
            </div>
          ))}
          <button
            aria-label="Mais"
            aria-expanded={isMore(area)}
            data-testid="professor-mais"
            onClick={() => setArea(isMore(area) ? "Aula de hoje" : "Mais")}
            className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-3 text-center transition hover:bg-white/10 ${isMore(area) ? "border-amber-500 bg-amber-500/20" : "border-white/15 bg-white/5"}`}
          >
            <span aria-hidden="true" className="text-4xl">⋯</span>
            <span className="text-lg font-bold">Mais</span>
            <span className="text-xs text-white/60">Atitudes, turmas e outros</span>
          </button>
        </div>
        {isMore(area) && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 sm:grid-cols-3 lg:grid-cols-6" data-testid="professor-mais-menu">
            {moreAreas.map((a) => (
              <div key={a.id} className="relative">
              <button
                aria-label={a.id}
                aria-current={area === a.id ? "page" : undefined}
                disabled={"soon" in a && a.soon}
                onClick={() => setArea(a.id)}
                className={`flex w-full min-h-16 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-sm font-semibold transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:grayscale disabled:hover:bg-transparent ${area === a.id ? "border-amber-500 bg-amber-500/20" : "border-white/15"}`}
              >
                <span aria-hidden="true" className="text-xl">{a.icon}</span>
                {a.id}
              </button>
              {"soon" in a && a.soon && <SoonBadge small />}
              </div>
            ))}
          </div>
        )}
      </nav>

      {error && (
        <div role="alert" className="rounded-xl border border-white/10 bg-white/5 p-4">
          {error} <button className={button} onClick={load}>Tentar novamente</button>
        </div>
      )}
      {data.classes.length === 0 && <p>Nenhuma turma atribuída a este professor. Peça à direção para vincular suas turmas.</p>}

      {area === "Chamada" && <TeacherRollCall classes={data.classes.map((c) => ({ id: c.id, name: c.name }))} today={new Date(nowMs - 3 * 3600_000).toISOString().slice(0, 10)} />}
      {area === "Aula de hoje" && <TeacherKids section="aula" />}
      {area === "Alunos" && <TeacherStudents classes={data.classes} />}
      {area === "Cadastrar aluno" && <TeacherNewStudent classes={data.classes.map((c) => ({ id: c.id, name: c.name }))} />}
      {area === "Gráficos da turma" && <ClassCharts />}
      {area === "Tarefas" && <StaffTasks />}
      {area === "Atitudes" && <AttitudesPanel />}
      {STUDENT_MESSAGES_ENABLED && area === "Recados" && <MessagesPanel />}
      {area === "Avisos aos pais" && <ParentNoticesPanel />}
      {area === "Perguntas" && <TeacherKids section="perguntas" />}
      {area === "Quiz ao vivo" && <TeacherLive />}
      {area === "Jogos" && <TeacherKids section="jogos" />}
      {area === "Turmas" && <TeacherClasses classes={data.classes} onSaved={load} />}
      {area === "Conteúdo" && <SyllabusManager />}
    </section>
  );
}

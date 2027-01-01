"use client";
import { StaffTasks } from "@/components/tasks/StaffTasks";
import { ClassCharts } from "@/components/class-progress/ClassCharts";
import { STUDENT_MESSAGES_ENABLED } from "@/lib/student-messages-flag";
import { EventsManager } from "@/components/common/EventsManager";
import { SyllabusManager } from "@/components/common/SyllabusManager";
import { useEffect, useState } from "react";
import type { DirectorDashboardData } from "@/lib/academic-service";
import DirectorAcademicForm, {
  type AcademicEditor,
} from "./DirectorAcademicForm";
import DirectorFinanceControls from "./DirectorFinanceControls";
import { DirectorKids } from "./DirectorKids";
import { DirectorGuests } from "./DirectorGuests";
import { TeacherPasswordReset } from "./TeacherPasswordReset";
import { TeacherRecoveryEmail } from "./TeacherRecoveryEmail";
import { AttitudesPanel } from "@/components/attitudes/AttitudesPanel";
import { ParentNoticesPanel } from "@/components/parents/ParentNoticesPanel";
import { MessagesPanel } from "@/components/messages/MessagesPanel";
import {
  api,
  buttonClass,
  dangerClass,
  fieldClass,
  statusLabel,
  dateLabel,
} from "./director-ui";
const tabs = [
  "Visão Geral",
  "Turmas",
  "Professores",
  "Gamificação e Leilões",
  "Alunos",
  "Gráficos da turma",
  "Tarefas",
  "Eventos",
  "Atitudes",
  "Recados",
  "Avisos aos pais",
  "Conteúdo Programático",
  "Contas de teste",
] as const;
type Tab = (typeof tabs)[number];
/** Navegação simples: 4 áreas no topo; o cadastro da escola (cursos, turmas, professores…) fica dentro de Configurações. */
const groups: { label: string; tabs: readonly Tab[] }[] = [
  { label: "Início", tabs: ["Visão Geral"] },
  { label: "Alunos", tabs: ["Alunos"] },
  { label: "Leilão", tabs: ["Gamificação e Leilões"] },
  { label: "Gráficos", tabs: ["Gráficos da turma"] },
  { label: "Tarefas", tabs: ["Tarefas"] },
  { label: "Configurações", tabs: ["Turmas", "Professores", "Eventos", "Atitudes", "Avisos aos pais", "Conteúdo Programático", "Contas de teste"] },
];
const settingsGroup = groups.find((g) => g.label === "Configurações")!;
const panel =
  "rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3";
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-slate-400 py-3">{children}</p>;
}
export function DirectorView() {
  const [data, setData] = useState<DirectorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<Tab>("Visão Geral");
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<AcademicEditor | null>(null);
  const [resetTeacher, setResetTeacher] = useState<{ id: string; name: string } | null>(null);
  const [emailTeacher, setEmailTeacher] = useState<{ id: string; name: string; recoveryEmail: string | null } | null>(null);
  const [kidsKey, setKidsKey] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    function onNavigate(event: Event) {
      const detail = (event as CustomEvent<import('@/lib/panel-navigation').PanelTarget>).detail;
      setClassId(''); setTeacherId(''); setSearch('');
      const mapping: Record<string, Tab> = { overview: 'Visão Geral', registrations: 'Alunos', students: 'Alunos', teachers: 'Professores', classes: 'Turmas', courses: 'Turmas', auction: 'Gamificação e Leilões' };
      setTab(mapping[detail.target] ?? 'Visão Geral');
      if (detail.classId) setClassId(detail.classId);
      if (detail.target === 'classes' && detail.id) setClassId(detail.id);
      if (detail.target === 'teachers' && detail.id) setTeacherId(detail.id);
      if (detail.target === 'auction' && detail.id) window.setTimeout(() => document.querySelector(`[data-testid="auction-${CSS.escape(detail.id!)}"]`)?.scrollIntoView({ block: 'center' }), 500);
    }
    window.addEventListener('panel:navigate', onNavigate);
    return () => window.removeEventListener('panel:navigate', onNavigate);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api("/api/director/dashboard", undefined, undefined, controller.signal)
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  async function reload() {
    const json = await api("/api/director/dashboard");
    setData(json);
    setError("");
  }
  async function retry() {
    setLoading(true);
    try {
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function mutate(url: string, method: string, body: unknown) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await api(url, method, body);
      await reload();
      setNotice("Alteração salva.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function navigate(next: Tab) {
    setTab(next);
    setClassId("");
    setTeacherId("");
    setSearch("");
  }
  function openClass(id: string) {
    navigate("Turmas");
    setClassId(id);
  }
  function editClass(id?: string) {
    const cls = data?.classes.find((c) => c.id === id);
    setEditor({
      kind: "classes",
      id,
      values: cls
        ? {
            name: cls.name,
            code: cls.code,
            courseId: cls.courseId,
            teacherId: cls.teacherId ?? "",
            daysOfWeek: cls.daysOfWeek,
            scheduleTime: cls.scheduleTime,
            durationMinutes: String(cls.durationMinutes),
            lessonsPerWeek: String(cls.lessonsPerWeek),
            startDate: cls.startDate.slice(0, 10),
            endDate: cls.endDate?.slice(0, 10) ?? "",
            status: cls.status,
            isTest: cls.isTest ? "true" : "",
          }
        : {
            name: "",
            code: "",
            courseId: "",
            teacherId: "",
            daysOfWeek: "",
            scheduleTime: "",
            durationMinutes: "180",
            lessonsPerWeek: "1",
            startDate: "",
            endDate: "",
          },
    });
  }
  function editPerson(kind: "teachers" | "students", id?: string) {
    const person =
      kind === "teachers"
        ? data?.teachers.find((t) => t.id === id)
        : data?.students.find((s) => s.id === id);
    setEditor({
      kind,
      id,
      values: {
        name: person?.name ?? "",
        // o login do aluno é o telefone: ao editar, em branco = não muda
        email: kind === "students" ? "" : (person?.email ?? ""),
        ...(kind === "teachers"
          ? {
              specialty:
                person && "specialty" in person ? (person.specialty ?? "") : "",
            }
          : {
              registrationNumber:
                person && "registrationNumber" in person
                  ? person.registrationNumber
                  : "",
            }),
      },
    });
  }
  if (loading)
    return (
      <p role="status" className="p-6 text-slate-300">
        Carregando painel do diretor…
      </p>
    );
  if (!data)
    return (
      <div className="p-6 text-white">
        <p role="alert">{error || "Não foi possível carregar o painel."}</p>
        <button className={buttonClass} onClick={retry}>
          Tentar novamente
        </button>
      </div>
    );
  const cls = data.classes.find((c) => c.id === classId);
  const teacher = data.teachers.find((t) => t.id === teacherId);
  const query = search.toLocaleLowerCase("pt-BR");
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-6 text-white sm:px-6">
      <header className="rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 to-[#0b1329] p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
          Fuctura Kids • Direção
        </p>
        <h1 className="text-2xl font-black mt-2">Olá, {data.director.name}.</h1>
        <p className="mt-2 text-sm text-slate-400">
          Gestão acadêmica da escola
        </p>
      </header>
      <nav
        aria-label="Áreas do diretor"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-2 md:grid-cols-4"
      >
        {groups.map((g) => {
          const active = g.tabs.includes(tab);
          return (
            <button
              key={g.label}
              aria-current={active ? "page" : undefined}
              onClick={() => { if (!active) navigate(g.tabs[0]); }}
              className={`${buttonClass} min-h-12 font-semibold ${active ? "bg-amber-500/25 border-amber-400" : ""}`}
            >
              {g.label}
            </button>
          );
        })}
      </nav>
      {settingsGroup.tabs.includes(tab) && (
        <nav aria-label="Configurações da escola" className="flex flex-wrap gap-2" data-testid="director-config-menu">
          {settingsGroup.tabs.map((t) => (
            <button
              key={t}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => navigate(t)}
              className={`${buttonClass} text-sm ${tab === t ? "bg-amber-500/25 border-amber-400" : ""}`}
            >
              {t}
            </button>
          ))}
        </nav>
      )}
      {error && (
        <div role="alert" className="text-rose-300">
          {error}
          <button className={buttonClass} onClick={retry}>
            Atualizar dados
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="text-emerald-300">
          {notice}
        </p>
      )}
      {tab === "Visão Geral" && (
        <>
          <h2 className="text-lg font-bold">Visão Geral</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {([
              ["Turmas ativas", data.metrics.activeClasses, "Turmas"],
              ["Alunos com matrícula ativa", data.metrics.activeStudents, "Alunos"],
              ["Professores vinculados", data.metrics.assignedTeachers, "Professores"],
            ] as [string, number, Tab][]).map(([label, value, target]) => (
              <button
                key={label}
                type="button"
                onClick={() => navigate(target)}
                className="group flex flex-col gap-1 rounded-2xl border border-amber-500/40 bg-slate-900/70 p-4 text-left shadow-sm transition hover:border-amber-400 hover:bg-amber-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                data-testid={`metric-${label}`}
              >
                <span className="text-sm text-slate-400">{label}</span>
                <strong className="block text-2xl text-amber-300">
                  {value}
                </strong>
                <span className="mt-1 text-xs font-semibold text-amber-200/80 group-hover:text-amber-200">Ver {target.toLowerCase()} →</span>
              </button>
            ))}
          </div>
          {data.metrics.testAccounts > 0 && (
            <p className="text-xs text-slate-400" data-testid="test-accounts-note">
              Não contam nesses números: {data.metrics.testAccounts} {data.metrics.testAccounts === 1 ? "conta de teste" : "contas de teste"} e as turmas marcadas como teste.
            </p>
          )}
        </>
      )}
      {tab === "Turmas" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Turmas</h2>
            <button
              className={buttonClass}
              disabled={!data.courses.length}
              onClick={() => editClass()}
            >
              Nova Turma
            </button>
          </div>
          {!data.courses.length && (
            <section className={`${panel} max-w-2xl`}>
              <p className="text-sm text-slate-300">Não há nenhum curso cadastrado no sistema, e a turma precisa de um. Fale com o suporte para criar o curso base.</p>
            </section>
          )}
          {cls ? (
            <section className="space-y-4">
              <div className={panel}>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={buttonClass}
                    onClick={() => setClassId("")}
                  >
                    Voltar às turmas
                  </button>
                  <button
                    className={buttonClass}
                    onClick={() => editClass(cls.id)}
                  >
                    Editar turma
                  </button>
                  {cls.status !== "FINISHED" ? (
                    <button
                      className={dangerClass}
                      disabled={busy}
                      data-testid="finish-class"
                      onClick={() => {
                        if (window.confirm(`Encerrar a turma ${cls.name}? Ela deixa de aparecer como ativa, mas alunos, aulas e histórico ficam guardados. Você pode reabrir depois.`))
                          void mutate("/api/director/classes", "PUT", { classId: cls.id, status: "FINISHED", reason: "Turma encerrada pela direção." });
                      }}
                    >
                      Encerrar turma
                    </button>
                  ) : (
                    <button
                      className={buttonClass}
                      disabled={busy}
                      data-testid="reopen-class"
                      onClick={() => void mutate("/api/director/classes", "PUT", { classId: cls.id, status: "ACTIVE", reason: "Turma reaberta pela direção." })}
                    >
                      Reabrir turma
                    </button>
                  )}
                </div>
                <h2 className="font-bold text-xl">{cls.name}</h2>
                <p>
                  {cls.code} • {cls.courseName} • {statusLabel[cls.status]}
                </p>
                <p>
                  {cls.daysOfWeek} • {cls.scheduleTime} • {cls.teacherName}
                </p>
                <p className="text-xs">
                  Módulos do curso:{" "}
                  {data.courses
                    .find((c) => c.id === cls.courseId)
                    ?.modules.map((m) => m.title)
                    .join(", ") || "Nenhum módulo cadastrado"}
                </p>
                <p className="text-sm">{cls.enrolledCount} alunos ativos</p>
              </div>
              <section className={panel}>
                <h3 className="font-bold">Alunos matriculados</h3>
                {cls.enrollments.length ? (
                  cls.enrollments.map((e) => (
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{e.name} • {statusLabel[e.status]}</span>
                      {e.status === "ACTIVE" && <button className={buttonClass} disabled={busy} onClick={() => {
                        if (window.confirm(`Remover ${e.name} desta turma? O histórico será preservado e você pode reativar depois.`)) {
                          void mutate("/api/director/enrollments", "PUT", { id: e.id, status: "DROPPED", reason: "Removido desta turma pela direção." });
                        }
                      }}>Remover da turma</button>}
                      {e.status === "DROPPED" && <button className={buttonClass} disabled={busy} data-testid="reactivate-enrollment" onClick={() => {
                        if (window.confirm(`Reativar ${e.name} nesta turma?`)) {
                          void mutate("/api/director/enrollments", "PUT", { id: e.id, status: "ACTIVE", reason: "Reativado nesta turma pela direção." });
                        }
                      }}>Reativar na turma</button>}
                    </div>
                  ))
                ) : (
                  <Empty>Turma sem alunos.</Empty>
                )}
              </section>
            </section>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.classes.length ? (
                data.classes.map((c) => (
                  <article
                    key={c.id}
                    data-testid={`class-${c.id}`}
                    className={panel}
                  >
                    <button
                      className="text-left font-bold text-lg text-amber-200"
                      onClick={() => openClass(c.id)}
                    >
                      {c.name}
                    </button>
                    <p>
                      {c.courseName} • {c.code} • {statusLabel[c.status]}
                      {c.isTest && <span className="ml-2 rounded bg-sky-500/20 px-1.5 text-[10px] font-bold uppercase text-sky-200" data-testid="class-test-badge">Teste</span>}
                    </p>
                    <p className="text-sm">
                      {c.teacherName} • {c.daysOfWeek} • {c.scheduleTime}
                    </p>
                    <p className="text-sm">
                      {c.enrolledCount} alunos ativos
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={buttonClass}
                        onClick={() => openClass(c.id)}
                      >
                        Ver turma
                      </button>
                      <button
                        className={buttonClass}
                        onClick={() => editClass(c.id)}
                      >
                        Editar turma
                      </button>
                    </div>
                  </article>
                ))
              ) : (
                <Empty>Escola sem turmas.</Empty>
              )}
            </div>
          )}
        </>
      )}
      {tab === "Professores" && (
        <>
          <div className="flex flex-wrap justify-between gap-3">
            <h2 className="font-bold text-lg">Professores</h2>
            <button
              className={buttonClass}
              onClick={() => editPerson("teachers")}
            >
              Cadastrar professor
            </button>
          </div>
          <label>
            Buscar professor
            <input
              className={fieldClass}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {data.teachers
            .filter((t) => t.name.toLocaleLowerCase("pt-BR").includes(query))
            .map((t) => (
              <article key={t.id} className={panel}>
                <button
                  className="font-bold text-amber-200"
                  onClick={() => setTeacherId(t.id)}
                >
                  {t.name}
                </button>
                {t.inactive && <span className="ml-2 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-rose-200" data-testid="teacher-inactive">desativado</span>}
                <p className="text-sm">
                  {t.specialty || "Especialidade não informada"} •{" "}
                  {t.assignedClassesCount} turmas
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    className={buttonClass}
                    onClick={() => editPerson("teachers", t.id)}
                  >
                    Editar professor
                  </button>
                  <button
                    className={buttonClass}
                    onClick={() => setResetTeacher({ id: t.id, name: t.name })}
                    data-testid="teacher-reset-password-btn"
                  >
                    Redefinir senha
                  </button>
                  <button
                    className={buttonClass}
                    onClick={() => setEmailTeacher({ id: t.id, name: t.name, recoveryEmail: t.recoveryEmail ?? null })}
                    data-testid="teacher-email-btn"
                  >
                    {t.recoveryEmail ? "E-mail de recuperação ✓" : "E-mail de recuperação"}
                  </button>
                  <button
                    className={buttonClass}
                    onClick={() => setTeacherId(t.id)}
                  >
                    Turmas
                  </button>
                </div>
              </article>
            ))}
          {!data.teachers.length && <Empty>Nenhum professor cadastrado.</Empty>}
          {teacher && (
            <section className={panel}>
              <h3 className="font-bold">Turmas de {teacher.name}</h3>
              {!teacher.classIds.length && <Empty>Professor sem turmas.</Empty>}
              {data.classes
                .filter((c) => c.teacherId === teacher.id)
                .map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center gap-3">
                    <button
                      className={buttonClass}
                      onClick={() => openClass(c.id)}
                    >
                      {c.name}
                    </button>
                    <button
                      className={buttonClass}
                      disabled={busy}
                      onClick={() =>
                        mutate("/api/director/classes", "PUT", {
                          classId: c.id,
                          teacherId: null,
                        })
                      }
                    >
                      Remover responsabilidade de {c.name}
                    </button>
                  </div>
                ))}
              <label>
                Atribuir turma
                <select
                  aria-label="Atribuir turma"
                  className={fieldClass}
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  <option value="">Selecione</option>
                  {data.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.teacherName}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className={buttonClass}
                disabled={busy || !classId}
                onClick={() =>
                  mutate("/api/director/classes", "PUT", {
                    classId,
                    teacherId: teacher.id,
                  })
                }
              >
                Atribuir professor
              </button>
            </section>
          )}
        </>
      )}
      {tab === "Gamificação e Leilões" && (
        <DirectorFinanceControls data={data} onChanged={reload} />
      )}
      {tab === "Gráficos da turma" && <ClassCharts />}
      {tab === "Tarefas" && <StaffTasks director />}
      {tab === "Alunos" && <DirectorKids key={kidsKey} onCreateStudent={() => editPerson("students")} />}
      {tab === "Eventos" && <EventsManager />}
      {tab === "Conteúdo Programático" && <SyllabusManager />}
      {tab === "Atitudes" && <AttitudesPanel />}
      {STUDENT_MESSAGES_ENABLED && tab === "Recados" && <MessagesPanel />}
      {tab === "Avisos aos pais" && <ParentNoticesPanel />}
      {tab === "Contas de teste" && <DirectorGuests />}
      {emailTeacher && <TeacherRecoveryEmail teacher={emailTeacher} onClose={() => setEmailTeacher(null)} onDone={(m) => { setNotice(m); setEmailTeacher(null); void reload(); }} />}
      {resetTeacher && <TeacherPasswordReset teacher={resetTeacher} onClose={() => setResetTeacher(null)} onDone={(m) => setNotice(m)} />}
      {editor && (
        <DirectorAcademicForm
          key={`${editor.kind}-${editor.id ?? "new"}`}
          editor={editor}
          data={data}
          onClose={() => setEditor(null)}
          onSaved={async () => {
            await reload();
            setKidsKey((k) => k + 1);
            setNotice("Cadastro salvo.");
          }}
        />
      )}
    </div>
  );
}

"use client";
import { useEffect, useMemo, useState } from "react";
import type { ClassProgress } from "@/lib/class-progress";
import { StudentProgress } from "@/components/student-progress/StudentProgress";
import { card, Empty, fmtDay, Meter, num, overallOf, plural, Stars, toneOf, Topic } from "@/components/student-progress/friendly";

type Opt = { id: string; name: string; kind: string };
type Sort = "name" | "help" | "best";
type Row = Extract<ClassProgress, { mode: "class" }>["students"][number];

const PERIODS = [
  { key: "30", label: "Últimos 30 dias", days: 30 },
  { key: "90", label: "Últimos 3 meses", days: 90 },
  { key: "180", label: "Últimos 6 meses", days: 180 },
];
const field = "w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const pill = (on: boolean) => `min-h-10 rounded-full border px-4 text-sm font-semibold ${on ? "border-amber-300 bg-amber-300/15 text-amber-200" : "border-slate-600 text-slate-200"}`;

/** Um aluno em um cartão: nome, carinha geral e três barrinhas (presença, nota, tarefas). */
function StudentCard({ s, onOpen, showClass }: { s: Row; onOpen: () => void; showClass: boolean }) {
  const o = overallOf(s);
  return (
    <li className="rounded-2xl border border-white/10 bg-black/20 p-3">
      <button type="button" data-testid="class-student-open" onClick={onOpen} aria-label={`Ver a jornada de ${s.name}`} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span>
          <span className="block text-base font-bold text-white">{s.name}</span>
          {showClass && s.className && <span className="block text-xs text-slate-400">{s.className}</span>}
        </span>
        <span className={`shrink-0 text-sm font-semibold ${o ? o.text : "text-slate-400"}`}><span aria-hidden="true">{o ? o.face : "⏳"} </span>{o ? o.word : "Sem dados ainda"}</span>
      </button>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <div><p className="mb-1 text-xs text-slate-300">📅 Presença {s.attendance === null ? "— ainda sem chamada" : `· ${s.attendance}%`}</p>{s.attendance !== null && <Meter pct={s.attendance} label={`Presença de ${s.name}`} />}</div>
        <div><p className="mb-1 text-xs text-slate-300">⭐ Nota {s.grade === null ? "— ainda sem notas" : `· ${num(s.grade)} de 10`}</p>{s.grade !== null && <Stars grade={s.grade} />}</div>
        <div><p className="mb-1 text-xs text-slate-300">✅ Tarefas {s.topics === null ? "— ainda sem tarefas" : `· ${s.topics}%`}</p>{s.topics !== null && <Meter pct={s.topics} label={`Tarefas de ${s.name}`} />}</div>
      </div>
      {(s.positive > 0 || s.attention > 0) && (
        <p className="mt-2 text-xs text-slate-300">{s.positive > 0 && <>👏 {plural(s.positive, "elogio", "elogios")}</>}{s.positive > 0 && s.attention > 0 && " · "}{s.attention > 0 && <span className="text-orange-200">💬 {plural(s.attention, "ponto para conversar", "pontos para conversar")} (só a equipe vê)</span>}</p>
      )}
    </li>
  );
}

/**
 * Como está a turma, em linguagem simples. Professor vê as turmas dele; a direção vê todas e a visão geral.
 * Cruzamento de presença e nota: em vez de pontos num plano, grupos com nome ("vão muito bem", "faltam bastante"...).
 */
export function ClassCharts() {
  const [opts, setOpts] = useState<{ overview: boolean; classes: Opt[] } | null>(null);
  const [classId, setClassId] = useState("");
  const [period, setPeriod] = useState("90");
  const [data, setData] = useState<ClassProgress | null>(null);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/class-progress?list=1", { cache: "no-store" }).then((r) => r.json().then((j) => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!live) return;
      if (!ok) return setError(j.error || "Não foi possível carregar as turmas.");
      setOpts(j);
      const real = j.classes.find((c: Opt) => c.kind === "class") ?? j.classes[0];
      setClassId(j.overview ? "ALL" : real?.id ?? "");
    }).catch(() => live && setError("Erro de conexão."));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!classId) return;
    let live = true;
    const days = PERIODS.find((p) => p.key === period)?.days ?? 90;
    const qs = new URLSearchParams({ classId, from: dayOf(new Date(Date.now() - days * 86400_000)) });
    fetch(`/api/class-progress?${qs}`, { cache: "no-store" }).then((r) => r.json().then((j) => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!live) return;
      if (!ok) { setError(j.error || "Não foi possível carregar."); setData(null); return; }
      setError(""); setData(j);
    }).catch(() => live && setError("Erro de conexão."));
    return () => { live = false; };
  }, [classId, period]);

  const students = useMemo(() => {
    const list = data?.mode === "class" ? [...data.students] : [];
    if (sort === "name") return list;
    const pct = (s: Row) => overallOf(s)?.pct ?? null;
    return list.sort((a, b) => {
      const pa = pct(a), pb = pct(b);
      if (pa === null || pb === null) return pa === pb ? 0 : pa === null ? 1 : -1;
      return sort === "help" ? pa - pb : pb - pa;
    });
  }, [data, sort]);

  if (openId) return <StudentProgress studentId={openId} onBack={() => setOpenId("")} />;

  const groups = [
    { key: "top", emoji: "🌟", title: "Vão muito bem", hint: "Presença e notas ótimas", list: students.filter((s) => (overallOf(s)?.pct ?? 0) >= 80) },
    { key: "grade", emoji: "📚", title: "Vêm às aulas, mas a nota pede apoio", hint: "Presença boa e nota abaixo de 6", list: students.filter((s) => (s.attendance ?? 0) >= 70 && s.grade !== null && s.grade < 6) },
    { key: "absent", emoji: "📞", title: "Faltam bastante", hint: "Presença abaixo de 70%", list: students.filter((s) => s.attendance !== null && s.attendance < 70) },
  ];

  return (
    <section className="space-y-4" data-testid="class-charts">
      <div className={card}>
        <h2 className="text-xl font-bold text-white">Como está a turma</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-slate-200">Turma
            <select aria-label="Turma" className={`${field} mt-1`} value={classId} onChange={(e) => setClassId(e.target.value)}>
              {opts?.overview && <option value="ALL">Todas as turmas (comparar)</option>}
              {opts?.classes.map((c) => <option key={c.id} value={c.id}>{c.kind === "academy" ? `${c.name} (todos os alunos)` : c.kind === "test" ? `${c.name} (teste)` : c.name}</option>)}
            </select>
          </label>
          <label className="text-sm text-slate-200">Período
            <select aria-label="Período" className={`${field} mt-1`} value={period} onChange={(e) => setPeriod(e.target.value)}>{PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select>
          </label>
        </div>
        {data && <p className="text-xs text-slate-400">{plural(data.totalStudents, "aluno", "alunos")}{data.mode === "overview" ? ". Cada aluno conta só na turma do dia dele, não na turma geral." : data.isAcademy ? ". Turma geral: todos os alunos do curso." : ""}</p>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Topic emoji="📅" title="Presença da turma" pct={data.summary.attendance} tone={data.summary.attendance === null ? undefined : toneOf(data.summary.attendance)}>{data.summary.attendance === null ? <span className="font-normal text-slate-300">Ainda sem chamada</span> : <>Vêm em {Math.round(data.summary.attendance)}% das aulas</>}</Topic>
            <Topic emoji="⭐" title="Nota média">{data.summary.grade === null ? <span className="font-normal text-slate-300">Ainda sem notas</span> : <><Stars grade={data.summary.grade} /><span className="block text-sm font-normal text-slate-300">{num(data.summary.grade)} de 10</span></>}</Topic>
            <Topic emoji="✅" title="Tarefas feitas" pct={data.summary.topics} tone={data.summary.topics === null ? undefined : toneOf(data.summary.topics)}>{data.summary.topics === null ? <span className="font-normal text-slate-300">Ainda sem tarefas</span> : <>Fazem {Math.round(data.summary.topics)}% das tarefas</>}</Topic>
            <Topic emoji="👏" title="Elogios">{data.summary.positive === 0 ? <span className="font-normal text-slate-300">Ainda sem elogios</span> : plural(data.summary.positive, "elogio", "elogios")}{data.summary.attention > 0 && <span className="block text-xs font-normal text-orange-200">💬 {plural(data.summary.attention, "ponto para conversar", "pontos para conversar")} (só a equipe vê)</span>}</Topic>
          </div>

          {data.mode === "overview" ? (
            <div className={card} data-testid="chart-turmas">
              <h3 className="text-lg font-semibold text-white">Turma por turma</h3>
              {data.classes.length === 0 ? <Empty>Nenhuma turma encontrada.</Empty> : (
                <ul className="grid gap-3 md:grid-cols-2">
                  {data.classes.map((c) => {
                    const o = overallOf(c);
                    return (
                      <li key={c.id} className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-3">
                        <button type="button" onClick={() => setClassId(c.id)} aria-label={`Abrir a turma ${c.name}`} className="flex min-h-11 w-full items-center justify-between gap-2 text-left">
                          <span><span className="block text-base font-bold text-white">{c.name}</span><span className="block text-xs text-slate-400">{plural(c.students, "aluno", "alunos")}</span></span>
                          <span className={`text-sm font-semibold ${o ? o.text : "text-slate-400"}`}><span aria-hidden="true">{o ? o.face : "⏳"} </span>{o ? o.word : "Sem dados ainda"}</span>
                        </button>
                        <div><p className="mb-1 text-xs text-slate-300">📅 Presença {c.attendance === null ? "— ainda sem chamada" : `· ${c.attendance}%`}</p>{c.attendance !== null && <Meter pct={c.attendance} label={`Presença de ${c.name}`} />}</div>
                        <div><p className="mb-1 text-xs text-slate-300">✅ Tarefas {c.topics === null ? "— ainda sem tarefas" : `· ${c.topics}%`}</p>{c.topics !== null && <Meter pct={c.topics} label={`Tarefas de ${c.name}`} />}</div>
                        <p className="text-xs text-slate-300">⭐ {c.grade === null ? "Ainda sem notas" : <>Nota média {num(c.grade)} de 10</>}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div className={card} data-testid="chart-grupos">
                <h3 className="text-lg font-semibold text-white">Quem merece um olhar</h3>
                <p className="text-sm text-slate-300">Juntamos presença e nota para mostrar quem vai bem e quem precisa de uma conversa.</p>
                {groups.every((g) => g.list.length === 0) ? <Empty>{students.some((x) => overallOf(x)) ? "Tudo certo por aqui: ninguém está com presença baixa nem nota baixa agora." : "Ainda não há presença nem notas para separar os alunos em grupos."}</Empty> : (
                  <div className="grid gap-3 md:grid-cols-3">
                    {groups.map((g) => (
                      <div key={g.key} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                        <p className="font-semibold text-white"><span aria-hidden="true">{g.emoji} </span>{g.title}</p>
                        <p className="mb-2 text-xs text-slate-400">{g.hint}</p>
                        {g.list.length === 0 ? <p className="text-sm text-slate-400">Ninguém por aqui.</p> : (
                          <ul className="flex flex-wrap gap-2">{g.list.map((s) => <li key={s.id}><button type="button" onClick={() => setOpenId(s.id)} className="min-h-10 rounded-full border border-slate-500 px-3 text-sm text-slate-100">{s.name.split(" ")[0]}</button></li>)}</ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={card} data-testid="chart-alunos">
                <h3 className="text-lg font-semibold text-white">Aluno por aluno</h3>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Ordenar alunos">
                  <button type="button" aria-pressed={sort === "name"} className={pill(sort === "name")} onClick={() => setSort("name")}>Ordem do nome</button>
                  <button type="button" aria-pressed={sort === "help"} className={pill(sort === "help")} onClick={() => setSort("help")}>Quem mais precisa de apoio</button>
                  <button type="button" aria-pressed={sort === "best"} className={pill(sort === "best")} onClick={() => setSort("best")}>Quem vai melhor</button>
                </div>
                {students.length === 0 ? <Empty>Nenhum aluno nesta turma.</Empty> : (
                  <ul className="space-y-3">{students.map((s) => <StudentCard key={s.id} s={s} showClass={data.isAcademy} onOpen={() => setOpenId(s.id)} />)}</ul>
                )}
                <p className="text-xs text-slate-400">Toque no aluno para ver a jornada completa.</p>
              </div>

              <div className={card} data-testid="chart-semanas">
                <h3 className="text-lg font-semibold text-white">Presença semana a semana</h3>
                {data.weekly.filter((w) => w.attendance !== null).length === 0 ? <Empty>Ainda não há chamadas neste período.</Empty> : (
                  <ul className="space-y-2">
                    {data.weekly.filter((w) => w.attendance !== null).slice(-8).map((w) => {
                      const t = toneOf(w.attendance as number);
                      return (
                        <li key={w.week} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-sm text-slate-200">
                          <span>Semana de {fmtDay(w.week)}</span>
                          <Meter pct={w.attendance as number} label={`Presença na semana de ${fmtDay(w.week)}`} />
                          <span className={`font-semibold ${t.text}`}><span aria-hidden="true">{t.face} </span>{w.attendance}%</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
// Gráficos da turma: as mesmas medidas da jornada do aluno, agora por turma. Todo aluno está na turma geral
// "Academia Bíblia 3D" e na turma do dia dele: a visão geral das turmas conta cada aluno só na turma do dia.
// Só leitura, só equipe. "Ponto para conversar" (atenção) é privado da equipe.

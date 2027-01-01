"use client";
import { useEffect, useMemo, useState } from "react";
import type { ClassProgress } from "@/lib/class-progress";
import { StudentProgress } from "@/components/student-progress/StudentProgress";
import { card, Empty, fmtDay, Meter, num, overallOf, plural, Stars, TabBar, toneOf, type TabItem } from "@/components/student-progress/friendly";

type Opt = { id: string; name: string; kind: string };
type Tab = "resumo" | "presenca" | "notas" | "tarefas" | "elogios" | "tempo";
type Sort = "name" | "help" | "best";
type Item = { id: string; name: string; sub?: string; attendance: number | null; grade: number | null; topics: number | null; positive: number; attention: number; usage: number | null };

const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

const PERIODS = [
  { key: "30", label: "Últimos 30 dias", days: 30 },
  { key: "90", label: "Últimos 3 meses", days: 90 },
  { key: "180", label: "Últimos 6 meses", days: 180 },
];
const field = "w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const pill = (on: boolean) => `min-h-10 rounded-full border px-4 text-sm font-semibold ${on ? "border-amber-300 bg-amber-300/15 text-amber-200" : "border-slate-600 text-slate-200"}`;
const Big = ({ children }: { children: React.ReactNode }) => <p className="text-2xl font-extrabold leading-snug text-white">{children}</p>;

/**
 * Como está a turma, em linguagem simples e um assunto por vez (botões grandes alternam entre resumo, presença,
 * notas, tarefas e elogios). Professor vê as turmas dele; a direção vê todas e a visão geral.
 * Cruzamento de presença e nota: grupos com nome ("vão muito bem", "faltam bastante"...), sem eixos nem pontos.
 */
export function ClassCharts() {
  const [opts, setOpts] = useState<{ overview: boolean; classes: Opt[] } | null>(null);
  const [classId, setClassId] = useState("");
  const [period, setPeriod] = useState("90");
  const [data, setData] = useState<ClassProgress | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("resumo");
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

  const isOverview = data?.mode === "overview";
  // Linhas da lista: alunos (turma aberta) ou turmas (visão geral da direção).
  const items: Item[] = useMemo(() => {
    if (!data) return [];
    if (data.mode === "overview") return data.classes.map((c) => ({ id: c.id, name: c.name, sub: plural(c.students, "aluno", "alunos"), attendance: c.attendance, grade: c.grade, topics: c.topics, positive: c.positive, attention: c.attention, usage: c.usage }));
    return data.students.map((s) => ({ id: s.id, name: s.name, sub: data.isAcademy ? s.className ?? undefined : undefined, attendance: s.attendance, grade: s.grade, topics: s.topics, positive: s.positive, attention: s.attention, usage: s.usage }));
  }, [data]);

  const sorted = useMemo(() => {
    if (sort === "name") return items;
    const pct = (s: Item) => overallOf(s)?.pct ?? null;
    return [...items].sort((a, b) => {
      const pa = pct(a), pb = pct(b);
      if (pa === null || pb === null) return pa === pb ? 0 : pa === null ? 1 : -1;
      return sort === "help" ? pa - pb : pb - pa;
    });
  }, [items, sort]);

  if (openId) return <StudentProgress studentId={openId} onBack={() => setOpenId("")} />;

  const open = (id: string) => (isOverview ? setClassId(id) : setOpenId(id));
  const who = isOverview ? "turma" : "aluno";
  const sum = data?.summary;
  const tabItems: TabItem<Tab>[] = [
    { key: "resumo", emoji: "🏠", label: "Resumo", value: plural(items.length, isOverview ? "turma" : "aluno", isOverview ? "turmas" : "alunos") },
    { key: "presenca", emoji: "📅", label: "Presença", value: sum?.attendance == null ? "sem chamada" : `${Math.round(sum.attendance)}%` },
    { key: "notas", emoji: "⭐", label: "Notas", value: sum?.grade == null ? "sem notas" : `média ${num(sum.grade)}` },
    { key: "tarefas", emoji: "✅", label: "Tarefas", value: sum?.topics == null ? "sem tarefas" : `${Math.round(sum.topics)}%` },
    { key: "elogios", emoji: "👏", label: "Elogios", value: String(sum?.positive ?? 0) },
    { key: "tempo", emoji: "⏱️", label: "Tempo", value: sum?.usage == null ? "sem registro" : `${fmtMin(Math.round(sum.usage))} por dia` },
  ];

  const groups = [
    { key: "top", emoji: "🌟", title: "Vão muito bem", hint: "Presença e notas ótimas", list: items.filter((s) => (overallOf(s)?.pct ?? 0) >= 80) },
    { key: "grade", emoji: "📚", title: "Vêm às aulas, mas a nota pede apoio", hint: "Presença boa e nota abaixo de 6", list: items.filter((s) => (s.attendance ?? 0) >= 70 && s.grade !== null && s.grade < 6) },
    { key: "absent", emoji: "📞", title: "Faltam bastante", hint: "Presença abaixo de 70%", list: items.filter((s) => s.attendance !== null && s.attendance < 70) },
  ];

  /** Linha de um assunto: nome à esquerda e, à direita, a barra, as estrelas ou a contagem. */
  const Row = ({ it, children }: { it: Item; children: React.ReactNode }) => (
    <li className="border-t border-white/10 py-3 first:border-t-0">
      <button type="button" data-testid="class-student-open" onClick={() => open(it.id)} aria-label={`Ver ${who} ${it.name}`} className="block min-h-11 w-full text-left">
        <span className="block text-base font-bold text-white">{it.name}{it.sub && <span className="ml-2 text-xs font-normal text-slate-400">{it.sub}</span>}</span>
        <span className="mt-1 block">{children}</span>
      </button>
    </li>
  );
  const Pending = ({ children }: { children: string }) => <span className="text-sm text-slate-400">{children}</span>;

  return (
    <section className="space-y-4" data-testid="class-charts">
      <div className={card}>
        <h2 className="text-xl font-bold text-white">Como está a turma</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-slate-200">Turma
            <select aria-label="Turma" className={`${field} mt-1`} value={classId} onChange={(e) => { setClassId(e.target.value); setTab("resumo"); }}>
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
        {data && <TabBar items={tabItems} active={tab} onChange={setTab} label="Assuntos da turma" />}
      </div>

      {data && sum && (
        <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={card}>
          {tab === "resumo" && (
            <div className="space-y-4" data-testid={isOverview ? "chart-turmas" : "chart-alunos"}>
              {!isOverview && (
                <div data-testid="chart-grupos" className="space-y-3">
                  <h3 className="text-lg font-semibold text-white">🔎 Quem merece um olhar</h3>
                  {groups.every((g) => g.list.length === 0) ? <Empty>{items.some((x) => overallOf(x)) ? "Tudo certo por aqui: ninguém está com presença baixa nem nota baixa agora." : "Ainda não há presença nem notas para separar os alunos em grupos."}</Empty> : (
                    <div className="grid gap-3 md:grid-cols-3">
                      {groups.map((g) => (
                        <div key={g.key} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                          <p className="font-semibold text-white"><span aria-hidden="true">{g.emoji} </span>{g.title}</p>
                          <p className="mb-2 text-xs text-slate-400">{g.hint}</p>
                          {g.list.length === 0 ? <p className="text-sm text-slate-400">Ninguém por aqui.</p> : (
                            <ul className="flex flex-wrap gap-2">{g.list.map((s) => <li key={s.id}><button type="button" onClick={() => open(s.id)} className="min-h-10 rounded-full border border-slate-500 px-3 text-sm text-slate-100">{s.name.split(" ")[0]}</button></li>)}</ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="space-y-2">
                <h3 className="text-lg font-semibold text-white">{isOverview ? "🏫 Turma por turma" : "👥 Aluno por aluno"}</h3>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Ordem da lista">
                  <button type="button" aria-pressed={sort === "name"} className={pill(sort === "name")} onClick={() => setSort("name")}>Ordem do nome</button>
                  <button type="button" aria-pressed={sort === "help"} className={pill(sort === "help")} onClick={() => setSort("help")}>Quem mais precisa de apoio</button>
                  <button type="button" aria-pressed={sort === "best"} className={pill(sort === "best")} onClick={() => setSort("best")}>Quem vai melhor</button>
                </div>
                {sorted.length === 0 ? <Empty>{isOverview ? "Nenhuma turma encontrada." : "Nenhum aluno nesta turma."}</Empty> : (
                  <ul>{sorted.map((it) => {
                    const o = overallOf(it);
                    return <Row key={it.id} it={it}><span className={`text-sm font-semibold ${o ? o.text : "text-slate-400"}`}><span aria-hidden="true">{o ? o.face : "⏳"} </span>{o ? o.word : "Sem dados ainda"}</span></Row>;
                  })}</ul>
                )}
                <p className="text-xs text-slate-400">{isOverview ? "Toque na turma para abrir." : "Toque no aluno para ver a jornada completa."}</p>
              </div>
            </div>
          )}

          {tab === "presenca" && (
            <div className="space-y-3" data-testid="chart-presenca">
              <h3 className="text-lg font-semibold text-white">📅 Presença</h3>
              {sum.attendance === null ? <Empty>Ainda não há chamada neste período.</Empty> : (
                <>
                  <Big>Em média, vêm em {Math.round(sum.attendance)}% das aulas</Big>
                  <Meter pct={sum.attendance} label="Presença da turma" />
                  <p className={`font-semibold ${toneOf(sum.attendance).text}`}><span aria-hidden="true">{toneOf(sum.attendance).face} </span>{toneOf(sum.attendance).word}</p>
                  <ul>{items.map((it) => <Row key={it.id} it={it}>{it.attendance === null ? <Pending>ainda sem chamada</Pending> : <span className="grid grid-cols-[1fr_5rem] items-center gap-3"><Meter pct={it.attendance} label={`Presença de ${it.name}`} /><span className={`text-sm font-semibold ${toneOf(it.attendance).text}`}><span aria-hidden="true">{toneOf(it.attendance).face} </span>{it.attendance}%</span></span>}</Row>)}</ul>
                  {data.mode === "class" && data.weekly.filter((w) => w.attendance !== null).length > 0 && (
                    <div data-testid="chart-semanas" className="space-y-2 border-t border-white/10 pt-3">
                      <h4 className="font-semibold text-white">Semana a semana</h4>
                      <ul className="space-y-2">
                        {data.weekly.filter((w) => w.attendance !== null).slice(-6).map((w) => {
                          const t = toneOf(w.attendance as number);
                          return (
                            <li key={w.week} className="grid grid-cols-[8rem_1fr_5rem] items-center gap-3 text-sm text-slate-200">
                              <span>Semana de {fmtDay(w.week)}</span>
                              <Meter pct={w.attendance as number} label={`Presença na semana de ${fmtDay(w.week)}`} />
                              <span className={`font-semibold ${t.text}`}><span aria-hidden="true">{t.face} </span>{w.attendance}%</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === "notas" && (
            <div className="space-y-3" data-testid="chart-notas">
              <h3 className="text-lg font-semibold text-white">⭐ Nota do professor</h3>
              {sum.grade === null ? <Empty>Ainda não há notas neste período. O professor dá a nota na Chamada.</Empty> : (
                <>
                  <div className="text-3xl"><Stars grade={sum.grade} /></div>
                  <Big>Média {num(sum.grade)} de 10</Big>
                  <ul>{items.map((it) => <Row key={it.id} it={it}>{it.grade === null ? <Pending>ainda sem notas</Pending> : <span className="flex items-center gap-3"><Stars grade={it.grade} /><span className="text-sm text-slate-300">{num(it.grade)}</span></span>}</Row>)}</ul>
                </>
              )}
            </div>
          )}

          {tab === "tarefas" && (
            <div className="space-y-3" data-testid="chart-topicos">
              <h3 className="text-lg font-semibold text-white">✅ Tarefas da aula</h3>
              {sum.topics === null ? <Empty>Ainda não há tarefas de aula neste período.</Empty> : (
                <>
                  <Big>Em média, fazem {Math.round(sum.topics)}% das tarefas</Big>
                  <Meter pct={sum.topics} label="Tarefas da turma" />
                  <p className={`font-semibold ${toneOf(sum.topics).text}`}><span aria-hidden="true">{toneOf(sum.topics).face} </span>{toneOf(sum.topics).word}</p>
                  <ul>{items.map((it) => <Row key={it.id} it={it}>{it.topics === null ? <Pending>ainda sem tarefas</Pending> : <span className="grid grid-cols-[1fr_5rem] items-center gap-3"><Meter pct={it.topics} label={`Tarefas de ${it.name}`} /><span className={`text-sm font-semibold ${toneOf(it.topics).text}`}><span aria-hidden="true">{toneOf(it.topics).face} </span>{it.topics}%</span></span>}</Row>)}</ul>
                </>
              )}
            </div>
          )}

          {tab === "tempo" && (
            <div className="space-y-3" data-testid="chart-tempo">
              <h3 className="text-lg font-semibold text-white">⏱️ Tempo no painel</h3>
              {sum.usage === null ? <Empty>Ainda não há tempo de uso registrado neste período.</Empty> : (
                <>
                  <Big>Nos dias em que entram, ficam em média {fmtMin(Math.round(sum.usage))}</Big>
                  <p className="text-sm text-slate-300">Só conta o tempo com a tela aberta e ativa. Toque em {who === "aluno" ? "um aluno" : "uma turma"} para ver o detalhe.</p>
                  <ul>{[...items].sort((a, b) => (b.usage ?? -1) - (a.usage ?? -1)).map((it) => (
                    <Row key={it.id} it={it}>{it.usage === null ? <Pending>ainda não entrou</Pending> : (
                      <span className="grid grid-cols-[1fr_5rem] items-center gap-3">
                        <span className="h-3 w-full overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, (it.usage / 120) * 100)}%` }} /></span>
                        <span className="text-sm font-semibold text-slate-100">{fmtMin(Math.round(it.usage))}</span>
                      </span>
                    )}</Row>
                  ))}</ul>
                </>
              )}
            </div>
          )}

          {tab === "elogios" && (
            <div className="space-y-3" data-testid="chart-comportamento">
              <h3 className="text-lg font-semibold text-white">👏 Elogios</h3>
              {sum.positive === 0 && sum.attention === 0 ? <Empty>Ainda não há elogios registrados neste período.</Empty> : (
                <>
                  <Big>{plural(sum.positive, "elogio", "elogios")}</Big>
                  <ul>{items.map((it) => <Row key={it.id} it={it}><span className="text-sm text-slate-100">{it.positive > 0 ? <>👏 {plural(it.positive, "elogio", "elogios")}</> : <span className="text-slate-400">nenhum elogio ainda</span>}{it.attention > 0 && <span className="ml-3 text-orange-200">💬 {plural(it.attention, "ponto para conversar", "pontos para conversar")} (só a equipe vê)</span>}</span></Row>)}</ul>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
// Gráficos da turma: as mesmas medidas da jornada do aluno, agora por turma. Todo aluno está na turma geral
// "Academia Bíblia 3D" e na turma do dia dele: a visão geral das turmas conta cada aluno só na turma do dia.
// Só leitura, só equipe. "Ponto para conversar" (atenção) é privado da equipe e não pode aparecer para famílias (v2).

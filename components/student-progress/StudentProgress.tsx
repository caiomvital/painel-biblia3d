"use client";
import { useEffect, useState } from "react";
import type { StudentProgress as Data } from "@/lib/student-progress";
import { card, Empty, fmtDay, Meter, num, overallOf, plural, Stars, TabBar, toneOf, type TabItem } from "./friendly";

type Tab = "presenca" | "notas" | "tarefas" | "elogios" | "pontos" | "trabalhos";

const PRESENCE: Record<string, { icon: string; word: string }> = {
  PRESENT: { icon: "✅", word: "Veio" },
  ABSENT: { icon: "❌", word: "Faltou" },
  EXCUSED: { icon: "📝", word: "Falta justificada" },
  PENDING: { icon: "➖", word: "Sem chamada" },
};

/** Caminho dos pontos ao longo do tempo: sem eixos nem números soltos, só a subida. */
function Journey({ points }: { points: { day: string; total: number }[] }) {
  const W = 300, H = 90, P = 10;
  const max = Math.max(...points.map((p) => p.total), 1);
  const x = (i: number) => P + ((W - 2 * P) * (points.length === 1 ? 0.5 : i / (points.length - 1)));
  const y = (v: number) => H - P - ((H - 2 * P) * v) / max;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Os pontos foram subindo ao longo do tempo" className="w-full max-w-md">
      <path d={path} fill="none" stroke="#fbbf24" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(points.length - 1)} cy={y(points[points.length - 1].total)} r={6} fill="#fbbf24" stroke="#0b1020" strokeWidth={2} />
    </svg>
  );
}

const Big = ({ children }: { children: React.ReactNode }) => <p className="text-2xl font-extrabold leading-snug text-white">{children}</p>;

/**
 * Jornada do aluno, em linguagem simples (a mesma que será mostrada às famílias na área dos pais, v2).
 * Um assunto de cada vez: os botões grandes alternam entre presença, notas, tarefas, elogios, pontos e trabalhos.
 * Hoje só professor e direção abrem. "Ponto de atenção" é privado da equipe e fica num bloco separado.
 */
export function StudentProgress({ studentId, onBack }: { studentId: string; onBack: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("presenca");
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch(`/api/student-progress?studentId=${encodeURIComponent(studentId)}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || "Não foi possível carregar.");
        if (live) setData(json);
      } catch (e) { if (live) setError(e instanceof Error ? e.message : "Erro de conexão."); }
    })();
    return () => { live = false; };
  }, [studentId]);

  const back = <button type="button" onClick={onBack} className="min-h-11 rounded-xl border border-slate-600 px-4 text-sm text-slate-200">← Voltar</button>;
  if (error) return <section className={card}>{back}<p role="alert" className="text-sm text-rose-300">{error}</p></section>;
  if (!data) return <section className={card}>{back}<p aria-live="polite" className="text-sm text-slate-300">Carregando…</p></section>;

  const { attendance, topics, attitudes, xp, works } = data;
  const first = data.student.name.split(" ")[0];
  const counted = attendance.lessons.filter((l) => l.status === "PRESENT" || l.status === "ABSENT" || l.status === "EXCUSED");
  const came = counted.filter((l) => l.status === "PRESENT").length;
  const topicPct = topics.total ? Math.round((topics.done / topics.total) * 100) : null;
  const graded = attendance.lessons.filter((l) => l.grade !== null).slice(-12).reverse();
  const overall = overallOf({ attendance: attendance.rate, grade: attendance.averageGrade, topics: topicPct });
  const praises = attitudes.recent.filter((a) => a.kind === "POSITIVE");
  const attention = attitudes.recent.filter((a) => a.kind !== "POSITIVE");
  const gained = xp.length > 1 ? xp[xp.length - 1].total - xp[0].total : 0;
  const nWorks = works.games.length + works.projects.length;

  const items: TabItem<Tab>[] = [
    { key: "presenca", emoji: "📅", label: "Presença", value: counted.length ? `${came} de ${counted.length} aulas` : "sem chamada" },
    { key: "notas", emoji: "⭐", label: "Notas", value: attendance.averageGrade === null ? "sem notas" : `média ${num(attendance.averageGrade)}` },
    { key: "tarefas", emoji: "✅", label: "Tarefas", value: topicPct === null ? "sem tarefas" : `${topics.done} de ${topics.total}` },
    { key: "elogios", emoji: "👏", label: "Elogios", value: String(attitudes.positive) },
    { key: "pontos", emoji: "🚀", label: "Pontos", value: String(data.student.currentXp) },
    { key: "trabalhos", emoji: "🎮", label: "Jogos", value: nWorks ? String(nWorks) : "nenhum ainda" },
  ];

  return (
    <section className="space-y-4" data-testid="student-progress">
      <div className={card}>
        {back}
        <h2 className="text-2xl font-bold text-white">A jornada de {first}</h2>
        <p className="text-sm text-slate-300">{data.student.classes.join(" · ") || "Sem turma ativa"}</p>
        {overall && <p className={`text-lg font-bold ${overall.text}`}><span aria-hidden="true">{overall.face} </span>{first}: {overall.word.toLowerCase()}!</p>}
        <TabBar items={items} active={tab} onChange={setTab} label="Assuntos da jornada" />
      </div>

      <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={card}>
        {tab === "presenca" && (
          <div className="space-y-3" data-testid="chart-presenca">
            <h3 className="text-lg font-semibold text-white">📅 Presença</h3>
            {counted.length === 0 ? <Empty>Ainda não há chamada registrada para este aluno.</Empty> : (
              <>
                <Big>{first} veio em {came} de {plural(counted.length, "aula", "aulas")}</Big>
                {attendance.rate !== null && <><Meter pct={attendance.rate} label="Presença" /><p className={`font-semibold ${toneOf(attendance.rate).text}`}><span aria-hidden="true">{toneOf(attendance.rate).face} </span>{toneOf(attendance.rate).word}</p></>}
                <ul className="divide-y divide-white/10">
                  {[...attendance.lessons].reverse().slice(0, 12).map((l) => {
                    const s = PRESENCE[l.status] ?? PRESENCE.PENDING;
                    return <li key={l.day} className="flex items-center gap-3 py-2 text-base text-white"><span className="w-14 text-sm font-semibold text-slate-300">{fmtDay(l.day)}</span><span aria-hidden="true">{s.icon}</span>{s.word}</li>;
                  })}
                </ul>
              </>
            )}
          </div>
        )}

        {tab === "notas" && (
          <div className="space-y-3" data-testid="chart-notas">
            <h3 className="text-lg font-semibold text-white">⭐ Nota do professor</h3>
            {attendance.averageGrade === null ? <Empty>Ainda não há notas. O professor dá a nota na Chamada.</Empty> : (
              <>
                <div className="text-3xl"><Stars grade={attendance.averageGrade} /></div>
                <Big>Média {num(attendance.averageGrade)} de 10</Big>
                <ul className="divide-y divide-white/10">
                  {graded.map((l) => <li key={l.day} className="flex items-center gap-3 py-2 text-base text-white"><span className="w-14 text-sm font-semibold text-slate-300">{fmtDay(l.day)}</span><Stars grade={l.grade as number} /><span className="text-sm text-slate-300">{num(l.grade as number)}</span></li>)}
                </ul>
              </>
            )}
          </div>
        )}

        {tab === "tarefas" && (
          <div className="space-y-3" data-testid="chart-topicos">
            <h3 className="text-lg font-semibold text-white">✅ Tarefas da aula</h3>
            {topicPct === null ? <Empty>Ainda não há tarefas de aula registradas.</Empty> : (
              <>
                <Big>{first} fez {topics.done} de {plural(topics.total, "tarefa", "tarefas")}</Big>
                <Meter pct={topicPct} label="Tarefas feitas" />
                <p className={`font-semibold ${toneOf(topicPct).text}`}><span aria-hidden="true">{toneOf(topicPct).face} </span>{toneOf(topicPct).word}</p>
                <ul className="space-y-3">
                  {[...topics.items].reverse().slice(0, 12).map((t) => (
                    <li key={t.day} className="space-y-1">
                      <p className="text-sm text-white"><span className="font-semibold text-slate-300">{fmtDay(t.day)}</span> · fez {t.done} de {t.total}{t.title ? ` — ${t.title}` : ""}</p>
                      <Meter pct={t.total ? (t.done / t.total) * 100 : 0} label={`Tarefas de ${fmtDay(t.day)}`} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {tab === "elogios" && (
          <div className="space-y-3" data-testid="chart-comportamento">
            <h3 className="text-lg font-semibold text-white">👏 Elogios</h3>
            {praises.length === 0 ? <Empty>Ainda não há elogios registrados. Eles aparecem aqui quando o professor registrar.</Empty> : (
              <>
                <Big>{plural(attitudes.positive, "elogio", "elogios")}</Big>
                <ul className="space-y-1.5 text-base text-slate-100">
                  {praises.map((a, i) => <li key={i}><span aria-hidden="true">👏 </span>{a.label}{a.note ? ` — ${a.note}` : ""} <span className="text-xs text-slate-400">({fmtDay(a.day)})</span></li>)}
                </ul>
              </>
            )}
            {attention.length > 0 && (
              <div className="rounded-xl border border-orange-300/30 bg-orange-400/5 p-3">
                <p className="text-sm font-semibold text-orange-200">💬 Para conversar (só a equipe vê; o aluno e a família não veem)</p>
                <ul className="mt-1 space-y-1 text-sm text-slate-200">
                  {attention.map((a, i) => <li key={i}>{a.label}{a.note ? ` — ${a.note}` : ""} <span className="text-xs text-slate-400">({fmtDay(a.day)})</span></li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "pontos" && (
          <div className="space-y-3" data-testid="chart-pontos">
            <h3 className="text-lg font-semibold text-white">🚀 Pontos conquistados</h3>
            <p className="text-4xl font-extrabold text-amber-300">{data.student.currentXp} <span className="text-base font-semibold text-slate-200">pontos · nível {data.student.level}</span></p>
            {xp.length === 0 ? <Empty>Ainda não há pontos neste período.</Empty> : (
              <>
                {xp.length > 1 && <Journey points={xp} />}
                {gained > 0 && <p className="text-base text-slate-100">{first} ganhou {gained} pontos nesse período. Continue assim!</p>}
              </>
            )}
          </div>
        )}

        {tab === "trabalhos" && (
          <div className="space-y-3" data-testid="progress-trabalhos">
            <h3 className="text-lg font-semibold text-white">🎮 Jogos e projetos</h3>
            {nWorks === 0 ? <Empty>Ainda não há jogo ou projeto publicado.</Empty> : (
              <ul className="space-y-2 text-base text-slate-100">
                {works.games.map((g, i) => <li key={`g${i}`}>🎮 {g.title}{g.className ? <span className="text-slate-400"> · {g.className}</span> : null} <span className="text-xs text-slate-300">({g.status === "APPROVED" ? "no ar" : g.status === "PENDING" ? "em revisão" : "precisa de ajustes"})</span></li>)}
                {works.projects.map((p, i) => <li key={`p${i}`}>🌐 {p.title}{p.className ? <span className="text-slate-400"> · {p.className}</span> : null}</li>)}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

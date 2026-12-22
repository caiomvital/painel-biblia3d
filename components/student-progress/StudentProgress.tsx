"use client";
import { useEffect, useState } from "react";
import type { StudentProgress as Data } from "@/lib/student-progress";
import { card, Empty, fmtDay, Meter, num, overallOf, plural, Stars, toneOf, Topic } from "./friendly";

const PRESENCE: Record<string, { icon: string; word: string }> = {
  PRESENT: { icon: "✅", word: "Veio" },
  ABSENT: { icon: "❌", word: "Faltou" },
  EXCUSED: { icon: "📝", word: "Falta justificada" },
  PENDING: { icon: "➖", word: "Sem chamada" },
};

/** Caminho dos pontos ao longo do tempo: sem eixos nem números soltos, só a subida. */
function Journey({ points }: { points: { day: string; total: number }[] }) {
  const W = 300, H = 70, P = 8;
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

/**
 * Ficha de progresso do aluno, em linguagem simples (a mesma que será mostrada às famílias na área dos pais, v2).
 * Hoje só professor e direção abrem. "Ponto de atenção" é privado da equipe e fica num bloco separado.
 */
export function StudentProgress({ studentId, onBack }: { studentId: string; onBack: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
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
  const gradedCount = attendance.lessons.filter((l) => l.grade !== null).length;
  const overall = overallOf({ attendance: attendance.rate, grade: attendance.averageGrade, topics: topicPct });

  // Aula por aula: junta presença, nota e tarefas do mesmo dia (mais recente primeiro).
  const days = new Map<string, { day: string; status?: string; grade?: number | null; done?: number; total?: number }>();
  for (const l of attendance.lessons) days.set(l.day, { ...(days.get(l.day) ?? { day: l.day }), status: l.status, grade: l.grade });
  for (const t of topics.items) days.set(t.day, { ...(days.get(t.day) ?? { day: t.day }), done: t.done, total: t.total });
  const lessons = [...days.values()].sort((a, b) => b.day.localeCompare(a.day)).slice(0, 12);

  const praises = attitudes.recent.filter((a) => a.kind === "POSITIVE");
  const attention = attitudes.recent.filter((a) => a.kind !== "POSITIVE");
  const gained = xp.length > 1 ? xp[xp.length - 1].total - xp[0].total : 0;

  return (
    <section className="space-y-4" data-testid="student-progress">
      <div className={card}>
        {back}
        <h2 className="text-2xl font-bold text-white">A jornada de {first}</h2>
        <p className="text-sm text-slate-300">{data.student.name} · {data.student.classes.join(" · ") || "Sem turma ativa"}</p>
        {overall && <p className={`text-lg font-bold ${overall.text}`}><span aria-hidden="true">{overall.face} </span>{first}: {overall.word.toLowerCase()}!</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Topic emoji="📅" title="Presença" pct={attendance.rate} tone={attendance.rate === null ? undefined : toneOf(attendance.rate)}>
            {counted.length === 0 ? <span className="font-normal text-slate-300">Ainda sem chamada</span> : <>Veio em {came} de {plural(counted.length, "aula", "aulas")}</>}
          </Topic>
          <Topic emoji="⭐" title="Nota do professor">
            {attendance.averageGrade === null ? <span className="font-normal text-slate-300">Ainda sem notas</span> : (
              <>
                <Stars grade={attendance.averageGrade} />
                <span className="block text-sm font-normal text-slate-300">Média {num(attendance.averageGrade)} de 10 · {plural(gradedCount, "aula avaliada", "aulas avaliadas")}</span>
              </>
            )}
          </Topic>
          <Topic emoji="✅" title="Tarefas da aula" pct={topicPct} tone={topicPct === null ? undefined : toneOf(topicPct)}>
            {topicPct === null ? <span className="font-normal text-slate-300">Ainda sem tarefas</span> : <>Fez {topics.done} de {plural(topics.total, "tarefa", "tarefas")}</>}
          </Topic>
          <Topic emoji="👏" title="Comportamento">
            {attitudes.positive === 0 ? <span className="font-normal text-slate-300">Ainda sem elogios</span> : <>{plural(attitudes.positive, "elogio", "elogios")}</>}
          </Topic>
        </div>
      </div>

      <div className={card} data-testid="chart-presenca">
        <h3 className="text-lg font-semibold text-white">Aula por aula</h3>
        {lessons.length === 0 ? <Empty>Ainda não há aulas registradas para este aluno.</Empty> : (
          <ul className="divide-y divide-white/10">
            {lessons.map((l) => {
              const s = PRESENCE[l.status ?? "PENDING"] ?? PRESENCE.PENDING;
              const pct = l.total ? Math.round(((l.done ?? 0) / l.total) * 100) : null;
              return (
                <li key={l.day} className="grid grid-cols-[3.5rem_1fr] items-center gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[3.5rem_9rem_1fr_1fr]">
                  <span className="text-sm font-semibold text-slate-300">{fmtDay(l.day)}</span>
                  <span className="text-sm text-white"><span aria-hidden="true">{s.icon} </span>{s.word}</span>
                  <span className="col-start-2 sm:col-start-auto">{l.grade !== null && l.grade !== undefined ? <Stars grade={l.grade} /> : <span className="text-xs text-slate-400">Sem nota</span>}</span>
                  <span className="col-start-2 text-xs text-slate-300 sm:col-start-auto">
                    {pct === null ? "Sem tarefas" : <>Fez {l.done} de {l.total} tarefas<span className="mt-1 block"><Meter pct={pct} label={`Tarefas de ${fmtDay(l.day)}`} /></span></>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={card} data-testid="chart-comportamento">
        <h3 className="text-lg font-semibold text-white">Elogios</h3>
        {praises.length === 0 ? <Empty>Ainda não há elogios registrados. Eles aparecem aqui quando o professor registrar.</Empty> : (
          <ul className="space-y-1.5 text-base text-slate-100">
            {praises.map((a, i) => <li key={i}><span aria-hidden="true">👏 </span>{a.label}{a.note ? ` — ${a.note}` : ""} <span className="text-xs text-slate-400">({fmtDay(a.day)})</span></li>)}
          </ul>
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

      <div className={card} data-testid="chart-pontos">
        <h3 className="text-lg font-semibold text-white">Pontos conquistados</h3>
        <p className="text-3xl font-extrabold text-amber-300">{data.student.currentXp} <span className="text-base font-semibold text-slate-200">pontos · nível {data.student.level}</span></p>
        {xp.length === 0 ? <Empty>Ainda não há pontos neste período.</Empty> : (
          <>
            {xp.length > 1 && <Journey points={xp} />}
            {gained > 0 && <p className="text-sm text-slate-200"><span aria-hidden="true">🚀 </span>{first} ganhou {gained} pontos nesse período.</p>}
          </>
        )}
      </div>

      <div className={card} data-testid="progress-trabalhos">
        <h3 className="text-lg font-semibold text-white">Jogos e projetos</h3>
        {works.games.length + works.projects.length === 0 ? <Empty>Ainda não há jogo ou projeto publicado.</Empty> : (
          <ul className="space-y-1.5 text-base text-slate-100">
            {works.games.map((g, i) => <li key={`g${i}`}>🎮 {g.title} <span className="text-xs text-slate-300">({g.status === "APPROVED" ? "no ar" : g.status === "PENDING" ? "em revisão" : "precisa de ajustes"})</span></li>)}
            {works.projects.map((p, i) => <li key={`p${i}`}>🌐 {p.title}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}

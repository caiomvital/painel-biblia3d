"use client";
import { useEffect, useState } from "react";
import type { StudentProgress as Data } from "@/lib/student-progress";

export const GREEN = "#34d399";
export const ROSE = "#fb7185";
export const AMBER = "#fbbf24";
export const GRAY = "#94a3b8";
const GRID = "rgba(148,163,184,0.25)";

export const card = "space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4";
export const fmtDay = (d: string) => d.split("-").reverse().slice(0, 2).join("/");
const STATUS: Record<string, { label: string; color: string; mark: string }> = {
  PRESENT: { label: "Veio", color: GREEN, mark: "✓" },
  ABSENT: { label: "Faltou", color: ROSE, mark: "✕" },
  EXCUSED: { label: "Falta justificada", color: GRAY, mark: "J" },
  PENDING: { label: "Sem chamada", color: GRAY, mark: "·" },
};

type Bar = { label: string; value: number; color: string; title: string };

/** Barras finas, base reta, uma só escala (0 até `max`). */
export function Bars({ bars, max, unit = "", ariaLabel }: { bars: Bar[]; max: number; unit?: string; ariaLabel: string }) {
  const W = 320, H = 130, L = 26, B = 22, T = 8;
  const n = bars.length;
  const slot = (W - L) / Math.max(n, 1);
  const bw = Math.min(18, slot * 0.6);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="w-full max-w-2xl">
      {[0, max / 2, max].map((g) => (
        <g key={g}>
          <line x1={L} x2={W} y1={y(g)} y2={y(g)} stroke={GRID} strokeWidth={1} />
          <text x={L - 4} y={y(g) + 3} textAnchor="end" fontSize={9} fill={GRAY}>{Math.round(g)}{unit}</text>
        </g>
      ))}
      {bars.map((b, i) => {
        const x = L + slot * i + (slot - bw) / 2;
        const top = y(b.value);
        return (
          <g key={i}>
            <title>{b.title}</title>
            <rect x={x} y={top} width={bw} height={Math.max(H - B - top, b.value > 0 ? 2 : 0)} rx={3} fill={b.color} />
            {(n <= 8 || i % Math.ceil(n / 8) === 0) && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={8} fill={GRAY}>{b.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function Legend({ items }: { items: [string, string][] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
      {items.map(([name, color]) => (
        <li key={name} className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-2.5 rounded-sm" style={{ background: color }} />{name}</li>
      ))}
    </ul>
  );
}

export function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-2xl font-bold text-white">{value}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: string }) {
  return <p className="rounded-xl border border-dashed border-white/15 p-3 text-sm text-slate-400">{children}</p>;
}

/** Linha de pontos acumulados ao longo do tempo. */
function Line({ points }: { points: { day: string; total: number }[] }) {
  const W = 320, H = 130, L = 34, B = 20, T = 10;
  const max = Math.max(...points.map((p) => p.total), 1);
  const x = (i: number) => L + ((W - L - 8) * (points.length === 1 ? 0.5 : i / (points.length - 1)));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pontos acumulados ao longo do tempo" className="w-full max-w-2xl">
      {[0, max / 2, max].map((g) => (
        <g key={g}>
          <line x1={L} x2={W} y1={y(g)} y2={y(g)} stroke={GRID} strokeWidth={1} />
          <text x={L - 4} y={y(g) + 3} textAnchor="end" fontSize={9} fill={GRAY}>{Math.round(g)}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke={AMBER} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={p.day} cx={x(i)} cy={y(p.total)} r={4} fill={AMBER} stroke="#0b1020" strokeWidth={2}><title>{`${fmtDay(p.day)}: ${p.total} pontos`}</title></circle>)}
      <text x={L} y={H - 4} fontSize={8} fill={GRAY}>{fmtDay(points[0].day)}</text>
      <text x={W - 8} y={H - 4} textAnchor="end" fontSize={8} fill={GRAY}>{fmtDay(points[points.length - 1].day)}</text>
    </svg>
  );
}

/** Ficha de progresso do aluno (professor e direção): gráficos de presença, notas, tópicos, atitudes e pontos. */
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
  if (!data) return <section className={card}>{back}<p aria-live="polite" className="text-sm text-slate-300">Carregando a ficha…</p></section>;

  const { attendance, topics, attitudes, xp, works } = data;
  const graded = attendance.lessons.filter((l) => l.grade !== null);
  const topicPct = topics.total ? Math.round((topics.done / topics.total) * 100) : null;

  return (
    <section className="space-y-4" data-testid="student-progress">
      <div className={card}>
        {back}
        <h2 className="text-xl font-bold text-white">{data.student.name}</h2>
        <p className="text-sm text-slate-300">{data.student.classes.join(" · ") || "Sem turma ativa"} · Nível {data.student.level} · {data.student.currentXp} pontos</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Tile label="Frequência" value={attendance.rate === null ? "—" : `${attendance.rate}%`} hint="das aulas com chamada" />
          <Tile label="Nota média" value={attendance.averageGrade === null ? "—" : String(attendance.averageGrade).replace(".", ",")} hint={`${graded.length} ${graded.length === 1 ? "aula com nota" : "aulas com nota"}`} />
          <Tile label="Tópicos feitos" value={topicPct === null ? "—" : `${topicPct}%`} hint={topics.total ? `${topics.done} de ${topics.total}` : undefined} />
          <Tile label="Atitudes" value={`${attitudes.positive} / ${attitudes.attention}`} hint="positivas / de atenção" />
        </div>
      </div>

      <div className={card} data-testid="chart-presenca">
        <h3 className="font-semibold text-white">Presença</h3>
        {attendance.lessons.length === 0 ? <Empty>Ainda não há chamada registrada para este aluno.</Empty> : (
          <>
            <ul className="flex flex-wrap gap-1.5" aria-label="Presença aula a aula">
              {attendance.lessons.map((l, i) => {
                const s = STATUS[l.status] ?? STATUS.PENDING;
                return <li key={i} title={`${fmtDay(l.day)}: ${s.label}`} className="flex size-8 items-center justify-center rounded-lg text-sm font-bold text-slate-950" style={{ background: s.color }}><span aria-label={`${fmtDay(l.day)}: ${s.label}`}>{s.mark}</span></li>;
              })}
            </ul>
            <Legend items={[["Veio ✓", GREEN], ["Faltou ✕", ROSE], ["Justificada J", GRAY]]} />
          </>
        )}
      </div>

      <div className={card} data-testid="chart-notas">
        <h3 className="font-semibold text-white">Nota do professor por aula</h3>
        {graded.length === 0 ? <Empty>Nenhuma nota dada ainda. O professor dá a nota (0 a 10) na Chamada.</Empty> : (
          <Bars ariaLabel="Nota de 0 a 10 em cada aula" max={10} bars={graded.map((l) => ({ label: fmtDay(l.day), value: l.grade as number, color: AMBER, title: `${fmtDay(l.day)}: nota ${l.grade}` }))} />
        )}
      </div>

      <div className={card} data-testid="chart-topicos">
        <h3 className="font-semibold text-white">O que fez e o que deixou de fazer</h3>
        {topics.items.length === 0 ? <Empty>Ainda não há tópicos de aula registrados.</Empty> : (
          <>
            <Bars ariaLabel="Porcentagem dos tópicos feitos em cada aula" max={100} unit="%" bars={topics.items.map((t) => ({ label: fmtDay(t.day), value: Math.round((t.done / t.total) * 100), color: t.done === t.total ? GREEN : AMBER, title: `${fmtDay(t.day)}${t.title ? ` – ${t.title}` : ""}: ${t.done} de ${t.total} tópicos` }))} />
            <Legend items={[["Todos os tópicos", GREEN], ["Parte dos tópicos", AMBER]]} />
          </>
        )}
      </div>

      <div className={card} data-testid="chart-comportamento">
        <h3 className="font-semibold text-white">Comportamento por semana</h3>
        {attitudes.weeks.length === 0 ? <Empty>Nenhuma atitude registrada neste período.</Empty> : (
          <>
            <Bars ariaLabel="Atitudes positivas por semana" max={Math.max(...attitudes.weeks.map((w) => Math.max(w.positive, w.attention)), 2)} bars={attitudes.weeks.flatMap((w) => [
              { label: fmtDay(w.week), value: w.positive, color: GREEN, title: `Semana de ${fmtDay(w.week)}: ${w.positive} positiva(s)` },
              { label: "", value: w.attention, color: ROSE, title: `Semana de ${fmtDay(w.week)}: ${w.attention} ponto(s) de atenção` },
            ])} />
            <Legend items={[["Positivas", GREEN], ["Ponto de atenção", ROSE]]} />
            <p className="text-xs text-slate-400">Pontos de atenção são só da equipe: o aluno e a família não veem.</p>
          </>
        )}
        {attitudes.recent.length > 0 && (
          <ul className="space-y-1 text-sm text-slate-200">
            {attitudes.recent.map((a, i) => <li key={i}><span className="text-slate-400">{fmtDay(a.day)}</span> · <span style={{ color: a.kind === "POSITIVE" ? GREEN : ROSE }}>{a.kind === "POSITIVE" ? "▲" : "●"}</span> {a.label}{a.note ? ` — ${a.note}` : ""}</li>)}
          </ul>
        )}
      </div>

      <div className={card} data-testid="chart-pontos">
        <h3 className="font-semibold text-white">Pontos ao longo do tempo</h3>
        {xp.length === 0 ? <Empty>Ainda não há pontos neste período.</Empty> : <Line points={xp} />}
      </div>

      <div className={card} data-testid="progress-trabalhos">
        <h3 className="font-semibold text-white">Jogos e projetos</h3>
        {works.games.length + works.projects.length === 0 ? <Empty>Nenhum jogo ou projeto publicado ainda.</Empty> : (
          <ul className="space-y-1 text-sm text-slate-200">
            {works.games.map((g, i) => <li key={`g${i}`}>🎮 {g.title} <span className="text-xs text-slate-400">({g.status === "APPROVED" ? "aprovado" : g.status === "PENDING" ? "em revisão" : "recusado"})</span></li>)}
            {works.projects.map((p, i) => <li key={`p${i}`}>🌐 {p.title} <span className="text-xs text-slate-400">({p.kind.toLowerCase()})</span></li>)}
          </ul>
        )}
      </div>
    </section>
  );
}

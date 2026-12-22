"use client";
import { useEffect, useMemo, useState } from "react";
import type { ClassProgress } from "@/lib/class-progress";
import { AMBER, Bars, card, Empty, fmtDay, GRAY, GREEN, Legend, ROSE, StudentProgress, Tile } from "@/components/student-progress/StudentProgress";

type Opt = { id: string; name: string; kind: string };
type Key = "attendance" | "grade" | "topics" | "positive" | "attention" | "xp" | "works";
const METRICS: { key: Key; label: string; unit: string; fixedMax?: number }[] = [
  { key: "attendance", label: "Frequência (%)", unit: "%", fixedMax: 100 },
  { key: "grade", label: "Nota média (0 a 10)", unit: "", fixedMax: 10 },
  { key: "topics", label: "Tópicos feitos (%)", unit: "%", fixedMax: 100 },
  { key: "positive", label: "Atitudes positivas", unit: "" },
  { key: "attention", label: "Pontos de atenção", unit: "" },
  { key: "xp", label: "Pontos ganhos", unit: "" },
  { key: "works", label: "Jogos enviados", unit: "" },
];
const metric = (k: Key) => METRICS.find((m) => m.key === k)!;
const field = "w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const show = (v: number | null, unit = "") => (v === null ? "—" : `${String(v).replace(".", ",")}${unit}`);

type Point = { id: string; name: string; x: number; y: number };

/** Cada aluno é um ponto: dá para ver, por exemplo, se quem falta mais também tem nota menor. */
function Scatter({ points, x, y }: { points: Point[]; x: Key; y: Key }) {
  const W = 320, H = 220, L = 34, B = 26, T = 10, R = 10;
  const max = (k: Key, vals: number[]) => metric(k).fixedMax ?? Math.max(...vals, 1);
  const mx = max(x, points.map((p) => p.x)), my = max(y, points.map((p) => p.y));
  const px = (v: number) => L + (W - L - R) * (v / mx);
  const py = (v: number) => T + (H - T - B) * (1 - v / my);
  const avgX = points.reduce((n, p) => n + p.x, 0) / (points.length || 1);
  const avgY = points.reduce((n, p) => n + p.y, 0) / (points.length || 1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Cada ponto é um aluno: ${metric(x).label} na horizontal e ${metric(y).label} na vertical`} className="w-full max-w-2xl" data-testid="scatter">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={L} x2={W - R} y1={py(my * f)} y2={py(my * f)} stroke="rgba(148,163,184,0.25)" />
          <text x={L - 4} y={py(my * f) + 3} textAnchor="end" fontSize={9} fill={GRAY}>{Math.round(my * f)}</text>
          <text x={px(mx * f)} y={H - 12} textAnchor="middle" fontSize={9} fill={GRAY}>{Math.round(mx * f)}</text>
        </g>
      ))}
      <line x1={px(avgX)} x2={px(avgX)} y1={T} y2={H - B} stroke={GRAY} strokeDasharray="4 3" />
      <line x1={L} x2={W - R} y1={py(avgY)} y2={py(avgY)} stroke={GRAY} strokeDasharray="4 3" />
      {points.map((p) => <circle key={p.id} cx={px(p.x)} cy={py(p.y)} r={5} fill={AMBER} stroke="#0b1020" strokeWidth={2}><title>{`${p.name}: ${p.x} × ${p.y}`}</title></circle>)}
      <text x={(L + W - R) / 2} y={H - 1} textAnchor="middle" fontSize={9} fill={GRAY}>{metric(x).label}</text>
    </svg>
  );
}

/** Gráficos da turma: cruza turmas, alunos e semanas. Professor vê as turmas dele; a direção vê todas e a visão geral. */
export function ClassCharts() {
  const [opts, setOpts] = useState<{ overview: boolean; classes: Opt[] } | null>(null);
  const [classId, setClassId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<ClassProgress | null>(null);
  const [error, setError] = useState("");
  const [yKey, setYKey] = useState<Key>("attendance");
  const [xKey, setXKey] = useState<Key>("grade");
  const [sortKey, setSortKey] = useState<Key | "name">("name");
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
    const qs = new URLSearchParams({ classId, ...(from ? { from } : {}), ...(to ? { to } : {}) });
    fetch(`/api/class-progress?${qs}`, { cache: "no-store" }).then((r) => r.json().then((j) => ({ ok: r.ok, j }))).then(({ ok, j }) => {
      if (!live) return;
      if (!ok) { setError(j.error || "Não foi possível carregar."); setData(null); return; }
      setError(""); setData(j);
    }).catch(() => live && setError("Erro de conexão."));
    return () => { live = false; };
  }, [classId, from, to]);

  const students = useMemo(() => {
    const list = data?.mode === "class" ? [...data.students] : [];
    if (sortKey === "name") return list;
    return list.sort((a, b) => (b[sortKey] ?? -1) - (a[sortKey] ?? -1));
  }, [data, sortKey]);

  if (openId) return <StudentProgress studentId={openId} onBack={() => setOpenId("")} />;

  const ym = metric(yKey), xm = metric(xKey);
  const barsFor = (list: { name: string; value: number | null }[]) => list.filter((r) => r.value !== null).sort((a, b) => (b.value as number) - (a.value as number));
  const maxOf = (vals: number[], m: typeof ym) => m.fixedMax ?? Math.max(...vals, 1);

  return (
    <section className="space-y-4" data-testid="class-charts">
      <div className={card}>
        <h2 className="text-lg font-bold text-white">Gráficos da turma</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs text-slate-300">Turma
            <select aria-label="Turma" className={`${field} mt-1`} value={classId} onChange={(e) => setClassId(e.target.value)}>
              {opts?.overview && <option value="ALL">Todas as turmas (comparar)</option>}
              {opts?.classes.map((c) => <option key={c.id} value={c.id}>{c.kind === "academy" ? `${c.name} (todos os alunos)` : c.kind === "test" ? `${c.name} (teste)` : c.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-slate-300">De<input type="date" aria-label="De" className={`${field} mt-1`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs text-slate-300">Até<input type="date" aria-label="Até" className={`${field} mt-1`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <label className="text-xs text-slate-300">Medida nos gráficos
            <select aria-label="Medida" className={`${field} mt-1`} value={yKey} onChange={(e) => setYKey(e.target.value as Key)}>{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
          </label>
        </div>
        {data && <p className="text-xs text-slate-400">Período: {fmtDay(data.period.from)} a {fmtDay(data.period.to)} · {data.totalStudents} {data.totalStudents === 1 ? "aluno" : "alunos"}{data.mode === "overview" ? ". Cada aluno conta só na turma do dia dele, não na turma geral." : data.isAcademy ? ". Turma geral: todos os alunos do curso." : ""}</p>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Tile label="Frequência" value={show(data.summary.attendance, "%")} hint="média dos alunos" />
            <Tile label="Nota média" value={show(data.summary.grade)} />
            <Tile label="Tópicos feitos" value={show(data.summary.topics, "%")} hint="média dos alunos" />
            <Tile label="Atitudes" value={`${data.summary.positive} / ${data.summary.attention}`} hint="positivas / de atenção" />
          </div>

          {data.mode === "overview" ? (
            <div className={card} data-testid="chart-turmas">
              <h3 className="font-semibold text-white">{ym.label} por turma</h3>
              {data.classes.length === 0 ? <Empty>Nenhuma turma encontrada.</Empty> : (() => {
                const rows = barsFor(data.classes.map((c) => ({ name: c.name, value: c[yKey] })));
                return rows.length === 0 ? <Empty>Sem dados nesse período.</Empty> : (
                  <Bars ariaLabel={`${ym.label} por turma`} max={maxOf(rows.map((r) => r.value as number), ym)} unit={ym.unit} bars={rows.map((r) => ({ label: r.name.match(/\d{1,2}h\d{2}/)?.[0] ?? r.name.slice(0, 7), value: r.value as number, color: AMBER, title: `${r.name}: ${show(r.value, ym.unit)}` }))} />
                );
              })()}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm text-slate-200">
                  <thead className="text-xs text-slate-400"><tr><th className="py-2">Turma</th><th>Alunos</th><th>Freq.</th><th>Nota</th><th>Tópicos</th><th>Atit. +/−</th></tr></thead>
                  <tbody>{data.classes.map((c) => (
                    <tr key={c.id} className="border-t border-slate-800">
                      <td className="py-2"><button type="button" className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => setClassId(c.id)}>{c.name}</button></td>
                      <td>{c.students}</td><td>{show(c.attendance, "%")}</td><td>{show(c.grade)}</td><td>{show(c.topics, "%")}</td><td>{c.positive} / {c.attention}</td>
                    </tr>))}</tbody>
                </table>
              </div>
            </div>
          ) : (
            <>
              <div className={card} data-testid="chart-alunos">
                <h3 className="font-semibold text-white">{ym.label} por aluno</h3>
                {(() => {
                  const rows = barsFor(students.map((s) => ({ name: s.name, value: s[yKey] })));
                  return rows.length === 0 ? <Empty>Sem dados desse tipo nesse período.</Empty> : (
                    <Bars ariaLabel={`${ym.label} por aluno`} max={maxOf(rows.map((r) => r.value as number), ym)} unit={ym.unit} bars={rows.map((r) => ({ label: r.name.split(" ")[0].slice(0, 6), value: r.value as number, color: AMBER, title: `${r.name}: ${show(r.value, ym.unit)}` }))} />
                  );
                })()}
              </div>

              <div className={card} data-testid="chart-cruzamento">
                <h3 className="font-semibold text-white">Cruzar duas medidas</h3>
                <label className="block text-xs text-slate-300">Medida na horizontal
                  <select aria-label="Medida na horizontal" className={`${field} mt-1`} value={xKey} onChange={(e) => setXKey(e.target.value as Key)}>{METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
                </label>
                {(() => {
                  const pts: Point[] = students.filter((s) => s[xKey] !== null && s[yKey] !== null).map((s) => ({ id: s.id, name: s.name, x: s[xKey] as number, y: s[yKey] as number }));
                  const left = students.length - pts.length;
                  return xKey === yKey ? <Empty>Escolha medidas diferentes para cruzar.</Empty> : pts.length === 0 ? <Empty>Nenhum aluno tem as duas medidas nesse período.</Empty> : (
                    <>
                      <Scatter points={pts} x={xKey} y={yKey} />
                      <p className="text-xs text-slate-400">Cada ponto é um aluno (toque e segure para ver o nome). Tracejado: média da turma. Na vertical: {ym.label.toLowerCase()}; na horizontal: {xm.label.toLowerCase()}.{left > 0 ? ` ${left} aluno(s) sem uma das medidas ficaram de fora.` : ""}</p>
                    </>
                  );
                })()}
              </div>

              <div className={card} data-testid="chart-semanas">
                <h3 className="font-semibold text-white">Semana a semana</h3>
                {data.weekly.length === 0 ? <Empty>Sem registros nesse período.</Empty> : (
                  <div className="grid gap-4 md:grid-cols-3">
                    <div><p className="mb-1 text-xs text-slate-300">Frequência (%)</p><Bars ariaLabel="Frequência por semana" max={100} unit="%" bars={data.weekly.filter((w) => w.attendance !== null).map((w) => ({ label: fmtDay(w.week), value: w.attendance as number, color: GREEN, title: `Semana de ${fmtDay(w.week)}: ${w.attendance}%` }))} /></div>
                    <div><p className="mb-1 text-xs text-slate-300">Nota média</p><Bars ariaLabel="Nota média por semana" max={10} bars={data.weekly.filter((w) => w.grade !== null).map((w) => ({ label: fmtDay(w.week), value: w.grade as number, color: AMBER, title: `Semana de ${fmtDay(w.week)}: ${w.grade}` }))} /></div>
                    <div><p className="mb-1 text-xs text-slate-300">Atitudes</p><Bars ariaLabel="Atitudes por semana" max={Math.max(...data.weekly.map((w) => Math.max(w.positive, w.attention)), 2)} bars={data.weekly.flatMap((w) => [
                      { label: fmtDay(w.week), value: w.positive, color: GREEN, title: `Semana de ${fmtDay(w.week)}: ${w.positive} positiva(s)` },
                      { label: "", value: w.attention, color: ROSE, title: `Semana de ${fmtDay(w.week)}: ${w.attention} de atenção` },
                    ])} /><Legend items={[["Positivas", GREEN], ["Atenção", ROSE]]} /></div>
                  </div>
                )}
              </div>

              <div className={card} data-testid="tabela-alunos">
                <h3 className="font-semibold text-white">Alunos</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm text-slate-200">
                    <thead className="text-xs text-slate-400">
                      <tr>
                        <th className="py-2"><button type="button" onClick={() => setSortKey("name")}>Aluno{sortKey === "name" ? " ↑" : ""}</button></th>
                        {METRICS.slice(0, 5).map((m) => <th key={m.key}><button type="button" onClick={() => setSortKey(m.key)}>{m.label.replace(/ \(.*\)/, "")}{sortKey === m.key ? " ↓" : ""}</button></th>)}
                      </tr>
                    </thead>
                    <tbody>{students.map((s) => (
                      <tr key={s.id} className="border-t border-slate-800">
                        <td className="py-2"><button type="button" data-testid="class-student-open" className="min-h-9 text-left font-semibold underline-offset-2 hover:underline" onClick={() => setOpenId(s.id)}>{s.name}</button>{data.isAcademy && s.className && <span className="block text-[11px] text-slate-400">{s.className}</span>}</td>
                        <td>{show(s.attendance, "%")}</td><td>{show(s.grade)}</td><td>{show(s.topics, "%")}</td><td>{s.positive}</td><td>{s.attention}</td>
                      </tr>))}</tbody>
                  </table>
                </div>
                <p className="text-xs text-slate-400">Toque no nome para abrir a ficha do aluno. Pontos de atenção são só da equipe.</p>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

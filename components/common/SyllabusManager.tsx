"use client";
import { useCallback, useEffect, useState } from "react";

type Mod = { title: string; description: string; topics: string };
type Course = { id: string; name: string; modules: { title: string; description: string | null; topics: string[] }[] };

const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const button = "rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";

async function call(url: string, method?: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Não foi possível concluir.");
  return json;
}
const toMods = (c: Course): Mod[] => c.modules.map((m) => ({ title: m.title, description: m.description ?? "", topics: m.topics.join("\n") }));

/** Conteúdo programático do curso. Os pais leem na "Área dos pais" do painel do aluno. */
export function SyllabusManager() {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [courseId, setCourseId] = useState("");
  const [mods, setMods] = useState<Mod[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await call("/api/syllabus");
      setCourses(d.courses);
      const first: Course | undefined = d.courses[0];
      if (first) { setCourseId(first.id); setMods(toMods(first)); }
    } catch (e: any) { setError(e.message); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  if (!courses) return <p className="text-sm text-slate-300">{error || "Carregando..."}</p>;
  if (courses.length === 0) return <p className="text-sm text-slate-300">Nenhum curso disponível. Peça à direção para vincular suas turmas.</p>;

  const change = (i: number, patch: Partial<Mod>) => setMods((cur) => cur.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const move = (i: number, d: number) => setMods((cur) => {
    const j = i + d; if (j < 0 || j >= cur.length) return cur;
    const next = [...cur]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const save = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      await call("/api/syllabus", "PUT", { courseId, modules: mods.map((m) => ({ title: m.title, description: m.description, topics: m.topics.split("\n") })) });
      setNotice("Conteúdo programático salvo. Os pais já podem ver.");
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  };

  return (
    <div className="space-y-4" data-testid="syllabus-manager">
      {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
      <p className="text-sm text-slate-300">Escreva o que será ensinado, em módulos (por exemplo, um por semana ou por tema). Os pais leem na Área dos pais do painel do aluno.</p>
      {courses.length > 1 && (
        <label className="block text-sm text-slate-200">Curso
          <select className={field} value={courseId} onChange={(e) => { const c = courses.find((x) => x.id === e.target.value); setCourseId(e.target.value); setMods(c ? toMods(c) : []); setNotice(""); }}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      {courses.length === 1 && <p className="font-semibold text-white">{courses[0].name}</p>}
      <ol className="space-y-3">
        {mods.map((m, i) => (
          <li key={i} className="space-y-2 rounded-xl border border-slate-800 p-3" data-testid={`syllabus-module-${i}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-amber-200">Módulo {i + 1}</p>
              <div className="flex gap-2">
                <button type="button" className={button} aria-label={`Subir módulo ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className={button} aria-label={`Descer módulo ${i + 1}`} disabled={i === mods.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className={button} onClick={() => setMods((cur) => cur.filter((_, j) => j !== i))}>Remover</button>
              </div>
            </div>
            <label className="block text-sm text-slate-200">Título
              <input className={field} maxLength={80} value={m.title} onChange={(e) => change(i, { title: e.target.value })} />
            </label>
            <label className="block text-sm text-slate-200">Resumo (opcional)
              <textarea className={field} rows={2} maxLength={300} value={m.description} onChange={(e) => change(i, { description: e.target.value })} />
            </label>
            <label className="block text-sm text-slate-200">Tópicos (um por linha)
              <textarea className={field} rows={4} value={m.topics} onChange={(e) => change(i, { topics: e.target.value })} />
            </label>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => setMods((cur) => [...cur, { title: "", description: "", topics: "" }])}>+ Adicionar módulo</button>
        <button type="button" className={button} disabled={busy} onClick={save} data-testid="syllabus-save">{busy ? "Salvando..." : "Salvar"}</button>
      </div>
    </div>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import { lessonsForSuffix } from "@/lib/syllabus-b3d50";

type Mod = { title: string; description: string; topics: string };
type Course = { id: string; name: string; modules: { title: string; description: string | null; topics: string[] }[] };
type Scope = { key: string; label: string; kind: "course" | "class"; id: string; modules: Mod[] };

const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
const button = "rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";

async function call(url: string, method?: string, body?: unknown) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Não foi possível concluir.");
  return json;
}
const toMods = (c: Course): Mod[] => c.modules.map((m) => ({ title: m.title, description: m.description ?? "", topics: m.topics.join("\n") }));

/** Conteúdo programático. Cada turma tem o seu (aulas e tópicos); o do curso vale para turmas que ainda não têm. Os pais leem na "Área dos pais". */
export function SyllabusManager() {
  const [scopes, setScopes] = useState<Scope[] | null>(null);
  const [key, setKey] = useState("");
  const [mods, setMods] = useState<Mod[]>([]);
  const [suffix, setSuffix] = useState<"A" | "B" | "C">("A");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await call("/api/syllabus");
      const list: Scope[] = [
        ...(d.classes as Course[]).map((c) => ({ key: `class:${c.id}`, label: `Turma: ${c.name}`, kind: "class" as const, id: c.id, modules: toMods(c) })),
        ...(d.courses as Course[]).map((c) => ({ key: `course:${c.id}`, label: `Curso (padrão): ${c.name}`, kind: "course" as const, id: c.id, modules: toMods(c) })),
      ];
      setScopes(list);
      if (list[0]) { setKey(list[0].key); setMods(list[0].modules); }
    } catch (e: any) { setError(e.message); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  if (!scopes) return <p className="text-sm text-slate-300">{error || "Carregando..."}</p>;
  if (scopes.length === 0) return <p className="text-sm text-slate-300">Nenhuma turma ou curso disponível. Peça à direção para vincular suas turmas.</p>;

  const scope = scopes.find((x) => x.key === key) ?? scopes[0];
  const isClass = scope.kind === "class";
  const unit = isClass ? "Aula" : "Módulo";
  const change = (i: number, patch: Partial<Mod>) => setMods((cur) => cur.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const move = (i: number, d: number) => setMods((cur) => {
    const j = i + d; if (j < 0 || j >= cur.length) return cur;
    const next = [...cur]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });
  const save = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      const modules = mods.map((m) => ({ title: m.title, description: m.description, topics: m.topics.split("\n") }));
      await call("/api/syllabus", "PUT", isClass ? { classId: scope.id, modules } : { courseId: scope.id, modules });
      setScopes((cur) => cur && cur.map((x) => (x.key === scope.key ? { ...x, modules: mods } : x)));
      setNotice("Conteúdo programático salvo. Os pais já podem ver.");
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  };
  const importLessons = () => {
    if (mods.length > 0 && !window.confirm("Isso troca a lista que está na tela pelas aulas do Diógenes (só vale depois de Salvar). Continuar?")) return;
    setMods(lessonsForSuffix(suffix).map((l) => ({ title: l.title, description: "", topics: l.topics.join("\n") })));
    setNotice("Aulas do Diógenes carregadas. Confira e clique em Salvar.");
  };

  return (
    <div className="space-y-4" data-testid="syllabus-manager">
      {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
      <p className="text-sm text-slate-300">Cada turma tem o seu conteúdo: as aulas e os tópicos. Os pais leem na Área dos pais, e ao registrar o dia no O que aprendi você escolhe a aula e os tópicos entram preenchidos.</p>
      <label className="block text-sm text-slate-200">Turma ou curso
        <select className={field} value={scope.key} data-testid="syllabus-scope" onChange={(e) => { const x = scopes.find((v) => v.key === e.target.value); setKey(e.target.value); setMods(x ? x.modules : []); setNotice(""); setError(""); }}>
          {scopes.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </label>
      {isClass && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-800 p-3">
          <label className="text-sm text-slate-200">Aulas do Diógenes (aula 50 em diante), turma
            <select className={field} value={suffix} onChange={(e) => setSuffix(e.target.value as "A" | "B" | "C")}>
              <option value="A">A</option><option value="B">B</option><option value="C">C</option>
            </select>
          </label>
          <button type="button" className={button} onClick={importLessons} data-testid="syllabus-import">Carregar as aulas</button>
        </div>
      )}
      <ol className="space-y-3">
        {mods.map((m, i) => (
          <li key={i} className="space-y-2 rounded-xl border border-slate-800 p-3" data-testid={`syllabus-module-${i}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-amber-200">{unit} {i + 1}</p>
              <div className="flex gap-2">
                <button type="button" className={button} aria-label={`Subir ${unit.toLowerCase()} ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className={button} aria-label={`Descer ${unit.toLowerCase()} ${i + 1}`} disabled={i === mods.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className={button} onClick={() => setMods((cur) => cur.filter((_, j) => j !== i))}>Remover</button>
              </div>
            </div>
            <label className="block text-sm text-slate-200">Título
              <input className={field} maxLength={80} value={m.title} onChange={(e) => change(i, { title: e.target.value })} />
            </label>
            {!isClass && (
              <label className="block text-sm text-slate-200">Resumo (opcional)
                <textarea className={field} rows={2} maxLength={300} value={m.description} onChange={(e) => change(i, { description: e.target.value })} />
              </label>
            )}
            <label className="block text-sm text-slate-200">Tópicos (um por linha)
              <textarea className={field} rows={4} value={m.topics} onChange={(e) => change(i, { topics: e.target.value })} />
            </label>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={() => setMods((cur) => [...cur, { title: "", description: "", topics: "" }])}>+ Adicionar {unit.toLowerCase()}</button>
        <button type="button" className={button} disabled={busy} onClick={save} data-testid="syllabus-save">{busy ? "Salvando..." : "Salvar"}</button>
      </div>
    </div>
  );
}

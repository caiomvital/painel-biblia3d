"use client";
import { useCallback, useEffect, useState } from "react";
import { readJson } from "@/lib/read-json";

type Setup = {
  classes: { id: string; name: string }[];
  canSchool: boolean;
  limits: { evaluationItems: number; noticeItems: number; itemChars: number; titleChars: number };
  notices: Notice[];
};
type Notice = { id: string; title: string; items: string[]; createdAt: string; audience: string };
type Stu = { id: string; name: string };

const panel = "rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3";
const field = "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-base text-white";
const primary = "w-full rounded-xl bg-amber-400 px-4 py-3 text-base font-bold text-slate-950 disabled:opacity-50";

async function call(url: string, method?: string, body?: unknown) {
  const res = await fetch(url, {
    method, headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await readJson(res);
  if (!res.ok) throw new Error(json.error || "Não foi possível concluir.");
  return json;
}
const fmt = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Recife" });

/** Cartão com título e explicação próprios: cada tarefa da Área dos pais fica separada das outras. */
function Card({ icon, title, hint, label, children }: { icon: string; title: string; hint: string; label: string; children: React.ReactNode }) {
  return (
    <section aria-label={label} className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900/70 p-4">
      <header className="flex items-start gap-3 border-b border-slate-700 pb-3">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-800 text-xl">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-lg font-bold leading-tight text-white">{title}</h3>
          <p className="text-sm text-slate-300">{hint}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

/** Área dos pais, lado de quem escreve: avaliação de cada aluno (fixada no topo) e avisos da turma ou da escola. */
export function ParentNoticesPanel() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // avaliação do aluno
  const [classId, setClassId] = useState("");
  const [students, setStudents] = useState<Stu[]>([]);
  const [studentId, setStudentId] = useState("");
  const [evalText, setEvalText] = useState("");
  const [evalBusy, setEvalBusy] = useState(false);

  // aviso
  const [audience, setAudience] = useState("");
  const [title, setTitle] = useState("");
  const [lines, setLines] = useState("");
  const [noticeBusy, setNoticeBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");

  const reload = useCallback(async () => {
    try {
      const s: Setup = await call("/api/parent-notices");
      setSetup(s);
      setClassId((c) => c || s.classes[0]?.id || "");
      setAudience((a) => a || s.classes[0]?.id || (s.canSchool ? "ALL" : ""));
    } catch (e: any) { setError(e.message); }
  }, []);
  useEffect(() => { const t = setTimeout(reload, 0); return () => clearTimeout(t); }, [reload]);

  useEffect(() => {
    if (!classId) return;
    let alive = true;
    call(`/api/attitudes?view=students&classId=${encodeURIComponent(classId)}`)
      .then((r) => { if (alive) { setStudents(r.students); setStudentId(""); setEvalText(""); } })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    call(`/api/parent-notices?view=evaluation&studentId=${encodeURIComponent(studentId)}`)
      .then((r) => { if (alive) setEvalText((r.items as string[]).join("\n")); })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [studentId]);

  const saveEval = async () => {
    if (evalBusy || !studentId) return;
    setEvalBusy(true); setError(""); setNotice("");
    try {
      const r = await call("/api/parent-notices", "POST", { action: "evaluation", studentId, items: evalText });
      setEvalText((r.items as string[]).join("\n"));
      const name = students.find((s) => s.id === studentId)?.name ?? "o aluno";
      setNotice(r.cleared ? `Avaliação de ${name} apagada.` : `Avaliação de ${name} salva. Os pais já veem na Área dos pais.`);
    } catch (e: any) { setError(e.message); }
    setEvalBusy(false);
  };

  const publish = async () => {
    if (noticeBusy) return;
    setNoticeBusy(true); setError(""); setNotice("");
    try {
      await call("/api/parent-notices", "POST", { action: "notice", classId: audience === "ALL" ? null : audience, title, items: lines });
      setTitle(""); setLines("");
      setNotice("Aviso publicado. Os pais já veem na Área dos pais.");
      await reload();
    } catch (e: any) { setError(e.message); }
    setNoticeBusy(false);
  };

  const remove = async (id: string) => {
    if (confirmDelete !== id) { setConfirmDelete(id); return; }
    setConfirmDelete(""); setError(""); setNotice("");
    try { await call(`/api/parent-notices?id=${encodeURIComponent(id)}`, "DELETE"); setNotice("Aviso apagado."); await reload(); }
    catch (e: any) { setError(e.message); }
  };

  if (!setup && !error) return <p role="status">Carregando…</p>;
  const lim = setup?.limits;

  return (
    <div className="space-y-4" data-testid="parent-notices-panel">
      <p className="text-sm text-slate-300">Aqui você escreve o que os pais leem na Área dos pais. São duas coisas diferentes: a <strong>avaliação de um aluno</strong> e os <strong>avisos</strong> para a turma ou a escola.</p>
      {error && <div role="alert" className="rounded-xl border border-red-500/60 bg-red-950/40 p-3 text-red-100">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-500/60 bg-emerald-950/40 p-3 text-emerald-100">{notice}</div>}
      {setup && setup.classes.length === 0 && !setup.canSchool && <p>Nenhuma turma atribuída a você. Peça à direção para vincular suas turmas.</p>}

      {setup && setup.classes.length > 0 && (
        <Card icon="🧒" label="Avaliação do aluno" title="Avaliação de um aluno"
          hint="Só os pais deste aluno veem. Fica fixada no topo da Área dos pais, com o resultado e como ele está indo.">
          <label className="block text-sm">Turma do aluno
            <select className={field} value={classId} onChange={(e) => setClassId(e.target.value)}>
              {setup.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">Aluno
            <select className={field} value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Escolha o aluno…</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          {studentId && (
            <>
              <label className="block text-sm">Tópicos da avaliação (até {lim?.evaluationItems}, um por linha)
                <textarea className={field} rows={5} maxLength={(lim?.evaluationItems ?? 6) * ((lim?.itemChars ?? 140) + 1)} value={evalText}
                  onChange={(e) => setEvalText(e.target.value)} placeholder={"Aluno participativo e dedicado\nAprende com rapidez\nBoa evolução nas atividades"} />
              </label>
              <button className={primary} disabled={evalBusy} onClick={saveEval}>{evalBusy ? "Salvando…" : "Salvar avaliação"}</button>
              <p className="text-xs text-white/60">Deixe em branco e salve para apagar a avaliação.</p>
            </>
          )}
        </Card>
      )}

      {setup && (setup.classes.length > 0 || setup.canSchool) && (
        <Card icon="📣" label="Novo aviso" title="Aviso para uma turma ou para a escola"
          hint="Todos os pais da turma escolhida (ou da escola) veem. Eles leem os 7 avisos mais recentes: use para eventos, cursos novos e datas.">
          <label className="block text-sm">Quem vai receber
            <select className={field} value={audience} onChange={(e) => setAudience(e.target.value)}>
              {setup.canSchool && <option value="ALL">Escola toda</option>}
              {setup.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">Título
            <input className={field} maxLength={lim?.titleChars} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Curso de Godot aberto" />
          </label>
          <label className="block text-sm">Texto (até {lim?.noticeItems} tópicos, um por linha)
            <textarea className={field} rows={4} value={lines} onChange={(e) => setLines(e.target.value)}
              placeholder="Iniciando o curso de programação com Godot em janeiro." />
          </label>
          <button className={primary} disabled={noticeBusy || !audience || !title.trim() || !lines.trim()} onClick={publish}>
            {noticeBusy ? "Publicando…" : "Publicar aviso"}
          </button>
        </Card>
      )}

      {setup && setup.notices.length > 0 && (
        <Card icon="📋" label="Avisos publicados" title="Avisos já publicados" hint="O que os pais estão vendo agora. Apague o que já passou.">
          <ul className="space-y-2">
            {setup.notices.map((n) => (
              <li key={n.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{n.title}</p>
                    <p className="text-xs text-white/60">{n.audience} · {fmt(n.createdAt)}</p>
                  </div>
                  <button className="shrink-0 rounded-lg border border-white/20 px-3 py-2 text-sm" onClick={() => remove(n.id)}>
                    {confirmDelete === n.id ? "Toque para confirmar" : "Apagar"}
                  </button>
                </div>
                <ul className="mt-2 list-disc pl-5 text-sm text-white/80">{n.items.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

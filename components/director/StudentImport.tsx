"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/common/Modal";
import { api, buttonClass, fieldClass, primaryClass } from "./director-ui";

type Status = "create" | "exists" | "move" | "similar" | "error";
type Suggestion = { classId: string; label: string; ignoreTeacher?: boolean; best?: boolean };
type Row = {
  line: number; name: string; phone: string; className: string; teacher: string; status: Status; message: string;
  suggestions?: Suggestion[]; warning?: string; pending?: boolean;
};
type Overrides = Record<number, { classId: string; ignoreTeacher?: boolean }>;
type Body = { csv: string } | { xlsx: string };

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const q = (v: string) => `"${v.replace(/"/g, '""')}"`;

function toBase64(buf: ArrayBuffer) {
  const bytes = new Uint8Array(buf); let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Lê o arquivo como UTF-8; se vier do Excel antigo (Windows-1252), converte para não estragar os acentos. */
async function readText(file: File) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1252").decode(buf); }
}

const badge: Record<Status, string> = {
  create: "bg-emerald-500/20 text-emerald-200",
  exists: "bg-slate-500/30 text-slate-200",
  move: "bg-sky-500/20 text-sky-200",
  similar: "bg-sky-500/20 text-sky-200",
  error: "bg-rose-500/20 text-rose-200",
};
const label: Record<Status, string> = { create: "Vai cadastrar", exists: "Já existe", move: "Já existe em outra turma", similar: "Nome igual, outro telefone", error: "Erro" };

/** Importação de alunos por planilha: 1) modelo e arquivo, 2) prévia linha a linha sem gravar nada, 3) importar. */
export function StudentImport({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [payload, setPayload] = useState<Body>({ csv: "" });
  const [overrides, setOverrides] = useState<Overrides>({});
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [created, setCreated] = useState<number | null>(null);
  const [saved, setSaved] = useState(0);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0); // só a resposta do arquivo mais recente vale

  const preview = async (body: Body, ov: Overrides) => {
    const mine = ++latest.current;
    setBusy(true); setError(""); setCreated(null);
    try {
      const r = await api("/api/director/students/import", "POST", { ...body, overrides: ov });
      if (mine === latest.current) setRows(r.rows);
    } catch (e) { if (mine === latest.current) setError((e as Error).message); }
    if (mine === latest.current) setBusy(false);
  };
  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 600_000) { setError("Arquivo grande demais. Envie até 300 alunos por vez."); return; }
    const body = /\.xlsx$/i.test(file.name) ? { xlsx: toBase64(await file.arrayBuffer()) } : { csv: await readText(file) };
    setRows(null); setOverrides({}); setPayload(body); setFileName(file.name); await preview(body, {});
  };
  /** "Você quis dizer…": usa a turma sugerida naquela linha e refaz a conferência. */
  const accept = async (line: number, s: Suggestion) => {
    const next = { ...overrides, [line]: { classId: s.classId, ...(s.ignoreTeacher ? { ignoreTeacher: true } : {}) } };
    setOverrides(next); await preview(payload, next);
  };
  const run = async () => {
    setBusy(true); setError("");
    try {
      const r = await api("/api/director/students/import", "POST", { ...payload, overrides, commit: true });
      setRows(r.rows); setCreated(r.created); setSaved(r.pending ?? 0); onDone();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  const count = (s: Status) => rows?.filter((r) => r.status === s).length ?? 0;
  // vão para "Não cadastrados": erros, alunos que já existem em outra turma e nomes iguais com outro telefone (linha repetida na planilha não entra)
  const toPending = rows?.filter((r) => r.status !== "create" && r.status !== "exists" && r.pending !== false).length ?? 0;
  const shown = rows ? (onlyErrors ? rows.filter((r) => r.status !== "create" && r.status !== "exists") : rows) : [];
  const done = created !== null;
  const n = count("create");

  return (
    <Modal
      title="Importar alunos por planilha"
      subtitle={done ? "Importação concluída." : "Uma linha por aluno. Nada é cadastrado antes de você confirmar."}
      onClose={onClose}
      footer={
        <>
          {!done && <button className={primaryClass} disabled={busy || (n === 0 && toPending === 0)} onClick={run} data-testid="import-run">
            {busy && rows ? "Importando…" : n > 0 ? `Importar ${n} ${n === 1 ? "aluno" : "alunos"}${toPending ? ` e guardar ${toPending} em Não cadastrados` : ""}` : `Guardar ${toPending} em Não cadastrados`}
          </button>}
          {toPending > 0 && (
            <button className={buttonClass} onClick={() => download("alunos-nao-cadastrados.csv", "linha;nome;telefone;turma;professor;motivo\n" + rows!.filter((r) => r.status !== "create" && r.status !== "exists").map((r) => [r.line, r.name, r.phone, r.className, r.teacher, r.message].map((v) => q(String(v))).join(";")).join("\n") + "\n")}>Baixar lista</button>
          )}
          <button className={`${buttonClass} ml-auto`} onClick={onClose}>{done ? "Fechar" : "Cancelar"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {!done && (
          <section className="space-y-2 rounded-2xl border border-slate-700 p-3">
            <h3 className="text-sm font-bold text-white">1. Planilha</h3>
            <p className="text-xs text-slate-300">Baixe o modelo, preencha no Excel (na coluna Turma escolha na lista: o professor aparece sozinho) e envie o arquivo aqui. Só o nome, o telefone do responsável e a turma são obrigatórios. Todos entram com a senha tecnologia e trocam no primeiro acesso. Também aceito arquivo CSV.</p>
            <div className="flex flex-wrap items-center gap-2">
              <a href="/api/director/students/template" download="modelo-alunos.xlsx" className={buttonClass} data-testid="import-template">Baixar modelo (Excel)</a>
              <label className="flex-1 text-sm text-slate-200">
                <span className="sr-only">Escolher a planilha</span>
                <input type="file" accept=".xlsx,.csv,text/csv,.txt" data-testid="import-file" className={`${fieldClass} !mt-0`} onChange={(e) => void choose(e.target.files?.[0])} />
              </label>
            </div>
            {fileName && <p className="text-xs text-slate-400">Arquivo: {fileName}</p>}
          </section>
        )}
        {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
        {busy && !rows && <p role="status" className="text-sm text-slate-300">Lendo a planilha…</p>}
        {rows && (
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-white">{done ? "Resultado" : "2. Confira antes de importar"}</h3>
            <p className="text-sm text-slate-200" data-testid="import-summary">
              {done ? <><strong>{created}</strong> {created === 1 ? "aluno cadastrado" : "alunos cadastrados"}. </> : <><strong>{n}</strong> para cadastrar. </>}
              {count("exists")} já existiam. {done ? <><strong>{saved}</strong> {saved === 1 ? "ficou" : "ficaram"} em Não cadastrados.</> : <>{toPending} {toPending === 1 ? "vai" : "vão"} para Não cadastrados{toPending ? " (você resolve depois, um a um)" : ""}.</>}
            </p>
            {done && saved > 0 && <p className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-100">Feche esta janela: a seção <strong>Não cadastrados</strong> aparece no topo da lista de Alunos, com a correção sugerida para cada linha.</p>}
            {toPending > 0 && (
              <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} /> Mostrar só o que não será cadastrado</label>
            )}
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-800">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-900 text-slate-400"><tr><th className="p-2">Linha</th><th>Aluno</th><th>Turma</th><th>Situação</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.line} className="border-t border-slate-800 align-top text-slate-200" data-testid="import-row">
                      <td className="p-2">{r.line}</td>
                      <td className="pr-2">{r.name || "—"}<div className="text-slate-500">{r.phone}</div></td>
                      <td className="pr-2">{r.className || "—"}</td>
                      <td className="pr-2 pb-2">
                        <span className={`rounded px-1.5 py-0.5 font-semibold ${badge[r.status]}`}>{label[r.status]}</span>
                        <div className="mt-0.5 text-slate-400">{r.message}</div>
                        {r.warning && <div className="mt-0.5 text-amber-300" data-testid="import-warning">⚠ {r.warning}</div>}
                        {!done && r.suggestions && r.suggestions.length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5" data-testid="import-suggestions">
                            <span className="text-amber-200">{r.suggestions[0].best || r.suggestions[0].ignoreTeacher ? "Você quis dizer:" : "Talvez seja uma destas:"}</span>
                            {r.suggestions.map((s) => (
                              <button key={s.classId} type="button" disabled={busy} onClick={() => void accept(r.line, s)} className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 font-semibold text-amber-100 hover:bg-amber-400/20 disabled:opacity-50">
                                {s.label}{s.ignoreTeacher ? " — cadastrar mesmo assim" : ""}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </Modal>
  );
}

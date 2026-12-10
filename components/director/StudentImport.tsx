"use client";

import { useRef, useState } from "react";
import { Modal } from "@/components/common/Modal";
import { api, buttonClass, fieldClass, primaryClass } from "./director-ui";

type Row = { line: number; name: string; phone: string; className: string; teacher: string; status: "create" | "exists" | "error"; message: string };

const TEMPLATE = "nome;telefone;turma;professor;responsavel;nascimento\nMaria Souza;81999998888;Nome da turma;Nome do professor;Ana Souza;15/03/2016\n";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const q = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** Lê o arquivo como UTF-8; se vier do Excel antigo (Windows-1252), converte para não estragar os acentos. */
async function readText(file: File) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1252").decode(buf); }
}

const badge: Record<Row["status"], string> = {
  create: "bg-emerald-500/20 text-emerald-200",
  exists: "bg-slate-500/30 text-slate-200",
  error: "bg-rose-500/20 text-rose-200",
};
const label: Record<Row["status"], string> = { create: "Vai cadastrar", exists: "Já existe", error: "Erro" };

/** Importação de alunos por planilha: 1) modelo e arquivo, 2) prévia linha a linha sem gravar nada, 3) importar. */
export function StudentImport({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [created, setCreated] = useState<number | null>(null);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0); // só a resposta do arquivo mais recente vale

  const preview = async (text: string) => {
    const mine = ++latest.current;
    setBusy(true); setError(""); setRows(null); setCreated(null);
    try {
      const r = await api("/api/director/students/import", "POST", { csv: text });
      if (mine === latest.current) setRows(r.rows);
    } catch (e) { if (mine === latest.current) setError((e as Error).message); }
    if (mine === latest.current) setBusy(false);
  };
  const choose = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 600_000) { setError("Arquivo grande demais. Envie até 300 alunos por vez."); return; }
    const text = await readText(file);
    setCsv(text); setFileName(file.name); await preview(text);
  };
  const run = async () => {
    setBusy(true); setError("");
    try { const r = await api("/api/director/students/import", "POST", { csv, commit: true }); setRows(r.rows); setCreated(r.created); onDone(); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  const count = (s: Row["status"]) => rows?.filter((r) => r.status === s).length ?? 0;
  const shown = rows ? (onlyErrors ? rows.filter((r) => r.status === "error") : rows) : [];
  const done = created !== null;

  return (
    <Modal
      title="Importar alunos por planilha"
      subtitle={done ? "Importação concluída." : "Uma linha por aluno. Nada é cadastrado antes de você confirmar."}
      onClose={onClose}
      footer={
        <>
          {!done && <button className={primaryClass} disabled={busy || count("create") === 0} onClick={run} data-testid="import-run">{busy && rows ? "Importando…" : `Importar ${count("create")} ${count("create") === 1 ? "aluno" : "alunos"}`}</button>}
          {count("error") > 0 && (
            <button className={buttonClass} onClick={() => download("alunos-com-erro.csv", "linha;nome;telefone;turma;professor;motivo\n" + rows!.filter((r) => r.status === "error").map((r) => [r.line, r.name, r.phone, r.className, r.teacher, r.message].map((v) => q(String(v))).join(";")).join("\n") + "\n")}>Baixar lista de erros</button>
          )}
          <button className={`${buttonClass} ml-auto`} onClick={onClose}>{done ? "Fechar" : "Cancelar"}</button>
        </>
      }
    >
      <div className="space-y-4">
        {!done && (
          <section className="space-y-2 rounded-2xl border border-slate-700 p-3">
            <h3 className="text-sm font-bold text-white">1. Planilha</h3>
            <p className="text-xs text-slate-300">Colunas: <strong>nome</strong>, <strong>telefone</strong> (do responsável, com DDD), <strong>turma</strong> e <strong>professor</strong> (só confere se é o professor da turma). Opcionais: <strong>responsavel</strong> e <strong>nascimento</strong> (dd/mm/aaaa). Todos entram com a senha tecnologia e trocam no primeiro acesso.</p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={buttonClass} onClick={() => download("modelo-alunos.csv", TEMPLATE)}>Baixar modelo</button>
              <label className="flex-1 text-sm text-slate-200">
                <span className="sr-only">Escolher a planilha</span>
                <input type="file" accept=".csv,text/csv,.txt" data-testid="import-file" className={`${fieldClass} !mt-0`} onChange={(e) => void choose(e.target.files?.[0])} />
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
              {done ? <><strong>{created}</strong> {created === 1 ? "aluno cadastrado" : "alunos cadastrados"}. </> : <><strong>{count("create")}</strong> para cadastrar. </>}
              {count("exists")} já existiam. {count("error")} com erro{count("error") ? " (não serão cadastrados)" : ""}.
            </p>
            {count("error") > 0 && (
              <label className="flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} /> Mostrar só os erros</label>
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
                      <td className="pr-2"><span className={`rounded px-1.5 py-0.5 font-semibold ${badge[r.status]}`}>{label[r.status]}</span><div className="mt-0.5 text-slate-400">{r.message}</div></td>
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

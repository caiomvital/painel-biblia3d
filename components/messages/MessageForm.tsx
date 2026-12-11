"use client";

import { useState } from "react";
import { Modal } from "@/components/common/Modal";
import { panelApi } from "@/components/layout/panel-ui";

const QUICK = [
  "Não foi possível colocar seu jogo aqui. Ajuste o jogo e fale com seu professor.",
  "Seu trabalho ficou ótimo! Parabéns!",
  "Fale comigo na próxima aula.",
];
const MAX = 300;
const field = "mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";

export type Recipient = { id: string; name: string; classes: string[] };

/**
 * Janela de recado. Três usos: novo para um aluno já escolhido (studentId), novo escolhendo na lista (students)
 * e edição de um recado enviado (messageId).
 */
export function MessageForm({ studentId, studentName, students, messageId, initialText = "", onClose, onSaved }: {
  studentId?: string; studentName?: string; students?: Recipient[]; messageId?: string; initialText?: string; onClose: () => void; onSaved: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [chosen, setChosen] = useState(studentId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await panelApi("/api/student-messages", {
        method: messageId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messageId ? { id: messageId, text } : { studentId: chosen, text }),
      });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={messageId ? "Editar recado" : "Enviar recado"}
      subtitle={studentName ? `Para ${studentName}` : "O aluno vê ao entrar no app"}
      onClose={onClose}
      onSubmit={save}
      footer={<>
        <button type="submit" disabled={busy || !text.trim() || (!messageId && !chosen)} data-testid="message-send" className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">{busy ? "Enviando…" : messageId ? "Salvar" : "Enviar recado"}</button>
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-100">Cancelar</button>
      </>}
    >
      <div className="space-y-4">
        {students && !studentId && (
          <label className="block text-sm text-slate-200">Aluno
            <select required value={chosen} onChange={(e) => setChosen(e.target.value)} data-testid="message-student" className={field}>
              <option value="">Escolha o aluno…</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.classes.join(", ")}</option>)}
            </select>
          </label>
        )}
        {!messageId && (
          <div>
            <p className="text-sm text-slate-200">Frases prontas (toque para usar e ajuste se quiser)</p>
            <div className="mt-2 flex flex-col items-start gap-2">
              {QUICK.map((q) => <button key={q} type="button" onClick={() => setText(q)} data-testid="message-quick" className="rounded-xl border border-slate-600 px-3 py-2 text-left text-sm text-slate-100 hover:bg-slate-800">{q}</button>)}
            </div>
          </div>
        )}
        <label className="block text-sm text-slate-200">Recado
          <textarea required rows={4} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} data-testid="message-text" className={field} />
          <span className="mt-1 block text-right text-xs text-slate-400">{text.length}/{MAX}</span>
        </label>
        {messageId && <p className="text-sm text-amber-200">Se você mudar o texto, o recado aparece de novo para o aluno.</p>}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      </div>
    </Modal>
  );
}

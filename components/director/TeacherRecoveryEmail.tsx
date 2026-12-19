"use client";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/common/Modal";
import { api, buttonClass, fieldClass, primaryClass } from "./director-ui";

/** A direção cadastra o e-mail para onde vai o link de "Esqueci minha senha" do professor. */
export function TeacherRecoveryEmail({ teacher, onClose, onDone }: { teacher: { id: string; name: string; recoveryEmail: string | null }; onClose: () => void; onDone: (message: string) => void }) {
  const [email, setEmail] = useState(teacher.recoveryEmail ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      await api("/api/director/teachers", "PATCH", { id: teacher.id, recoveryEmail: email });
      onDone(email.trim() ? `E-mail de recuperação de ${teacher.name} salvo.` : `E-mail de recuperação de ${teacher.name} apagado.`);
      onClose();
    } catch (err) { setError((err as Error).message); }
    finally { setSaving(false); }
  }

  return (
    <Modal
      title="E-mail de recuperação"
      subtitle={teacher.name}
      onClose={onClose}
      onSubmit={save}
      footer={<>
        <button className={primaryClass} disabled={saving} data-testid="teacher-email-save">{saving ? "Salvando…" : "Salvar"}</button>
        <button type="button" className={buttonClass} onClick={onClose} disabled={saving}>Cancelar</button>
      </>}
    >
      <div className="space-y-3 text-sm text-slate-200">
        <p>O link de “Esqueci minha senha” vai para este endereço. Confira letra por letra. O login não muda.</p>
        <label className="block">E-mail
          <input type="email" className={fieldClass} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="teacher-email-input" autoComplete="off" />
        </label>
        {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">{error}</p>}
      </div>
    </Modal>
  );
}

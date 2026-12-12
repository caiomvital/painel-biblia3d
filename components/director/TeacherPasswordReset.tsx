"use client";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/common/Modal";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { api, buttonClass, fieldClass, primaryClass } from "./director-ui";

// sem 0/O, 1/I/l: a senha provisória vai ser ditada ao professor
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function generate(): string {
  const bytes = new Uint32Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join("");
}

/** A direção define uma senha provisória para o professor; ele precisa criar a dele na próxima entrada. */
export function TeacherPasswordReset({ teacher, onClose, onDone }: { teacher: { id: string; name: string }; onClose: () => void; onDone: (message: string) => void }) {
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    try {
      await api("/api/director/teachers", "PATCH", { id: teacher.id, newPassword: password });
      onDone(`Senha de ${teacher.name} redefinida. Passe a senha provisória a ele: no próximo acesso vai criar a própria.`);
      onClose();
    } catch (err) { setError((err as Error).message); }
    finally { setSaving(false); }
  }

  return (
    <Modal
      title="Redefinir senha do professor"
      subtitle={teacher.name}
      onClose={onClose}
      onSubmit={save}
      footer={<>
        <button className={primaryClass} disabled={saving || password.length < 5} data-testid="teacher-reset-save">{saving ? "Salvando…" : "Redefinir senha"}</button>
        <button type="button" className={buttonClass} onClick={onClose} disabled={saving}>Cancelar</button>
      </>}
    >
      <div className="space-y-3 text-sm text-slate-200">
        <p>Defina uma senha provisória. {teacher.name} entra com ela e será obrigado a criar uma senha nova. Se ele estiver logado agora, sai da conta.</p>
        <label className="block">Senha provisória (5 caracteres ou mais)
          <PasswordInput className={fieldClass} required minLength={5} value={password} visible={visible} onVisibleChange={setVisible} onChange={(e) => setPassword(e.target.value)} data-testid="teacher-reset-password" autoComplete="new-password" />
        </label>
        <button type="button" className={buttonClass} onClick={() => { setPassword(generate()); setVisible(true); }} data-testid="teacher-reset-generate">Gerar uma senha</button>
        {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">{error}</p>}
      </div>
    </Modal>
  );
}

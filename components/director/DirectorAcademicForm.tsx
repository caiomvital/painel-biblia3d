"use client";
import { Modal } from "@/components/common/Modal";
import { useState, type FormEvent } from "react";
import type { DirectorDashboardData } from "@/lib/academic-service";
import { api, buttonClass, dangerClass, fieldClass, primaryClass, statusLabel } from "./director-ui";
import { PasswordInput } from "@/components/ui/PasswordInput";
export type AcademicEditor = {
  kind: "classes" | "teachers" | "students";
  id?: string;
  values: Record<string, string>;
};
export default function DirectorAcademicForm({
  editor,
  data,
  onClose,
  onSaved,
}: {
  editor: AcademicEditor;
  data: DirectorDashboardData;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  // Só existe um curso base: ao criar uma turma ele já vem escolhido.
  const [values, setValues] = useState(() => (
    editor.kind === "classes" && !editor.id && !editor.values.courseId && data.courses.length === 1
      ? { ...editor.values, courseId: data.courses[0].id }
      : editor.values
  ));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const names = { classes: "turma", teachers: "professor", students: "aluno" };
  function input(key: string, label: string, type = "text", required = true) {
    return (
      <label className="block" key={key}>
        {label}
        {type === "password" ? (
          <PasswordInput
            autoComplete="new-password"
            className={fieldClass}
            required={required}
            value={values[key] ?? ""}
            minLength={key === "initialPassword" ? 5 : undefined}
            onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
          />
        ) : (
          <input
            autoComplete="off"
            className={fieldClass}
            type={type}
            required={required}
            value={values[key] ?? ""}
            min={type === "number" ? 1 : undefined}
            onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
          />
        )}
      </label>
    );
  }
  function select(
    key: string,
    label: string,
    options: { id: string; name: string }[],
    required = false,
    empty = "Não atribuído",
  ) {
    return (
      <label className="block">
        {label}
        <select
          aria-label={label}
          className={fieldClass}
          required={required}
          value={values[key] ?? ""}
          onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
        >
          <option value="">{empty}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload =
        editor.kind === "classes"
          ? {
              ...values,
              teacherId: values.teacherId || null,
              endDate: values.endDate || null,
              durationMinutes: Number(values.durationMinutes),
              lessonsPerWeek: Number(values.lessonsPerWeek),
              isTest: values.isTest === "true",
              ...(editor.id ? { classId: editor.id } : {}),
            }
          : { ...values, ...(editor.id ? { id: editor.id } : {}) };
      await api(
        `/api/director/${editor.kind}`,
        editor.id ? "PUT" : "POST",
        payload,
      );
      await onSaved();
      onClose();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const teacher = editor.kind === "teachers" && editor.id ? data.teachers.find((t) => t.id === editor.id) : undefined;
  async function toggleTeacher() {
    if (!teacher) return;
    const off = !teacher.inactive;
    if (off && !window.confirm(`Desativar ${teacher.name}? Ele não entra mais no painel, mas as aulas e o histórico ficam guardados. Você pode reativar depois.`)) return;
    setSaving(true); setError("");
    try { await api("/api/director/access", "POST", { kind: "teacher", id: teacher.id, active: !off }); await onSaved(); onClose(); }
    catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  }
  return (
    <Modal
      title={`${editor.id ? "Editar" : "Cadastrar"} ${names[editor.kind]}`}
      subtitle={editor.id ? "Altere os dados e toque em Salvar." : "Preencha os dados e toque em Salvar."}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          <button className={primaryClass} disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>
          <button type="button" className={buttonClass} onClick={onClose} disabled={saving}>Cancelar</button>
          {teacher && (
            <button type="button" className={`${teacher.inactive ? buttonClass : dangerClass} ml-auto`} onClick={toggleTeacher} disabled={saving}>
              {teacher.inactive ? "Reativar professor" : "Desativar professor"}
            </button>
          )}
        </>
      }
    >
      {teacher?.inactive && <p className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">Este professor está desativado: não consegue entrar. Toque em Reativar professor para liberar de novo.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
          {input("name", "Nome")}
          {editor.kind === "classes" ? (
            <>
              {input("code", "Código")}
              {select(
                "courseId",
                "Curso",
                data.courses,
                true,
                "Selecione um curso",
              )}
              {select("teacherId", "Professor responsável", data.teachers.filter((t) => !t.inactive || t.id === values.teacherId))}
              {input("daysOfWeek", "Dias da semana")}
              {input("scheduleTime", "Horário")}
              {input("durationMinutes", "Duração em minutos", "number")}
              {input("lessonsPerWeek", "Aulas por semana", "number")}
              {input("startDate", "Data inicial", "date")}
              {input("endDate", "Data final", "date", false)}
              {editor.id &&
                select(
                  "status",
                  "Situação da turma",
                  ["ACTIVE", "FINISHED", "UPCOMING"].map((id) => ({
                    id,
                    name: statusLabel[id],
                  })),
                  true,
                )}
              <label className="flex items-start gap-2 text-sm text-slate-200">
                <input
                  type="checkbox"
                  data-testid="class-is-test"
                  checked={values.isTest === "true"}
                  onChange={(e) => setValues((v) => ({ ...v, isTest: e.target.checked ? "true" : "" }))}
                  className="mt-1 h-4 w-4"
                />
                <span>Turma de teste<span className="block text-xs text-slate-400">Continua funcionando, mas não conta nos números da direção.</span></span>
              </label>
            </>
          ) : (
            <>
              {input("email", editor.kind !== "students" ? "Login" : editor.id ? "Telefone do responsável (em branco = não muda)" : "Telefone do responsável com DDD (é o login)", editor.kind === "students" ? "tel" : "text", !(editor.kind === "students" && editor.id))}
              {!editor.id && input("initialPassword", editor.kind === "students" ? "Senha inicial (opcional: em branco, usa \"tecnologia\")" : "Senha inicial (5 caracteres ou mais)", "password", editor.kind !== "students" && process.env.NODE_ENV === "production")}
              {editor.kind === "students" && !editor.id &&
                select("classId", "Turma", data.classes.map((c) => ({ id: c.id, name: c.name })), false, "Sem turma")}
              {editor.kind === "teachers"
                ? input("specialty", "Especialidade", "text", false)
                : input(
                    "registrationNumber",
                    "Número da matrícula (opcional)",
                    "text",
                    false,
                  )}
            </>
          )}
          {input("reason", "Motivo da alteração (opcional)", "text", false)}
          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200 sm:col-span-2">
              {error}
            </p>
          )}
      </div>
    </Modal>
  );
}

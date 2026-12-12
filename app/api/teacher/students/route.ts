import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { trackedChange } from "@/lib/panel-events";
import { publicError } from "@/lib/operational-log";
import { registerStudentByTeacher, setStudentActiveByTeacher, updateStudentByTeacher } from "@/lib/teacher-students";

async function teacherSession() {
  const session = await getSession();
  if (!session) return { response: NextResponse.json({ error: "Não autenticado." }, { status: 401 }) };
  if (session.role !== "PROFESSOR") return { response: NextResponse.json({ error: "Acesso restrito ao corpo docente." }, { status: 403 }) };
  return { session };
}

export async function POST(request: NextRequest) {
  const auth = await teacherSession();
  if ("response" in auth) return auth.response;
  try {
    const body = await request.json();
    const student = await trackedChange(auth.session, "Aluno cadastrado pelo professor", "", undefined, () => registerStudentByTeacher(auth.session.id, body ?? {}));
    return NextResponse.json({ student: { id: student.id, name: student.name } }, { status: 201 });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode ?? 400;
    return NextResponse.json({ error: publicError(error, "Erro ao cadastrar aluno.", "teacher.students.failed") }, { status });
  }
}

/** { studentId, name?, phone? } corrige o cadastro; { studentId, active, classId? } desativa ou reativa na turma do professor. */
export async function PATCH(request: NextRequest) {
  const auth = await teacherSession();
  if ("response" in auth) return auth.response;
  try {
    const body = (await request.json()) ?? {};
    const studentId = String(body.studentId ?? "");
    const result = typeof body.active === "boolean"
      ? await trackedChange(auth.session, body.active ? "Aluno reativado pelo professor" : "Aluno desativado pelo professor", studentId, undefined, () => setStudentActiveByTeacher(auth.session.id, body).then((r) => ({ id: studentId, ...r })))
      : await trackedChange(auth.session, "Cadastro de aluno corrigido pelo professor", studentId, undefined, () => updateStudentByTeacher(auth.session.id, body));
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode ?? 400;
    return NextResponse.json({ error: publicError(error, "Erro ao atualizar aluno.", "teacher.students.update.failed") }, { status });
  }
}

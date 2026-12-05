import { prisma } from "./prisma";
import { createStudentByDirector, studentPhone } from "./academic-service";
import { assignedTeacherClass } from "./teacher-enrollments";
import { UserError } from "./user-error";

/** Cadastro de aluno pelo professor: só em turma dele, e o aluno fica aguardando a liberação da direção. */
export async function registerStudentByTeacher(userId: string, data: { name?: unknown; phone?: unknown; classId?: unknown }) {
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 120) throw new UserError("Escreva o nome do aluno.");
  if (typeof data.classId !== "string" || !data.classId) throw new UserError("Escolha a turma.");
  await assignedTeacherClass(userId, data.classId);
  const phone = studentPhone(String(data.phone ?? ""));
  // irmãos dividem o telefone; o que não pode é o mesmo nome com o mesmo telefone
  const same = await prisma.student.findFirst({ where: { guardianPhone: phone, user: { name: { equals: name, mode: "insensitive" } } }, select: { id: true } });
  if (same) throw new UserError("Esse aluno já está cadastrado com esse telefone.");
  // sem senha nem pontos: o professor não escolhe nenhum dos dois
  return createStudentByDirector({ name, email: phone, classId: data.classId });
}

/** Alunos das turmas do professor que ainda esperam a liberação da direção. */
export async function pendingStudentsForTeacher(userId: string) {
  const rows = await prisma.student.findMany({
    where: { accessPending: true, enrollments: { some: { status: "ACTIVE", class: { teacher: { userId } } } } },
    select: { id: true, user: { select: { name: true } }, enrollments: { where: { status: "ACTIVE", class: { teacher: { userId } } }, select: { class: { select: { name: true } } } } },
    orderBy: { user: { name: "asc" } },
  });
  return rows.map((s) => ({ id: s.id, name: s.user.name, className: s.enrollments[0]?.class.name ?? "" }));
}

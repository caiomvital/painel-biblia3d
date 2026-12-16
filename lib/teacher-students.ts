import { prisma } from "./prisma";
import { ACADEMY_CLASS_CODE, createStudentByDirector, studentPhone } from "./academic-service";
import { assignedTeacherClass } from "./teacher-enrollments";
import { UserError } from "./user-error";
import { setAccountActive } from "./account-status";
import { alreadyRegisteredMessage } from "./already-registered";

/** Cadastro de aluno pelo professor: só em turma dele; o aluno já pode entrar, sem liberação da direção. */
export async function registerStudentByTeacher(userId: string, data: { name?: unknown; phone?: unknown; classId?: unknown }) {
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 120) throw new UserError("Escreva o nome do aluno.");
  if (typeof data.classId !== "string" || !data.classId) throw new UserError("Escolha a turma.");
  await assignedTeacherClass(userId, data.classId);
  const phone = studentPhone(String(data.phone ?? ""));
  // irmãos dividem o telefone; o que não pode é o mesmo nome com o mesmo telefone
  const same = await prisma.student.findFirst({
    where: { guardianPhone: phone, user: { name: { equals: name, mode: "insensitive" } } },
    select: { user: { select: { deactivatedAt: true } }, enrollments: { where: { status: "ACTIVE" }, select: { class: { select: { name: true, code: true } } } } },
  });
  if (same) throw new UserError(alreadyRegisteredMessage(same.user.deactivatedAt != null, same.enrollments.map((e) => e.class).filter((c) => c.code !== ACADEMY_CLASS_CODE).map((c) => c.name)));
  // sem senha nem pontos: o professor não escolhe nenhum dos dois
  return createStudentByDirector({ name, email: phone, classId: data.classId, released: true });
}

const forbidden = (m: string) => Object.assign(new UserError(m), { statusCode: 403 });

/** Matrículas do aluno em turmas deste professor (qualquer situação) e se há matrícula ativa em turma de outro. */
async function ownership(userId: string, studentId: string) {
  const teacher = await prisma.teacher.findUnique({ where: { userId }, select: { id: true } });
  if (!teacher) throw forbidden("Perfil de professor não encontrado.");
  const rows = await prisma.enrollment.findMany({ where: { studentId }, select: { classId: true, status: true, class: { select: { teacherId: true, status: true, code: true } } } });
  const real = rows.filter((r) => r.class.code !== ACADEMY_CLASS_CODE);
  const mine = real.filter((r) => r.class.teacherId === teacher.id);
  if (mine.length === 0) throw forbidden("Esse aluno não é de uma turma sua.");
  const activeElsewhere = real.some((r) => r.status === "ACTIVE" && r.class.teacherId !== teacher.id);
  return { mine, activeElsewhere };
}

/** Corrige nome ou telefone do responsável de um aluno das turmas do professor. */
export async function updateStudentByTeacher(userId: string, data: { studentId?: unknown; name?: unknown; phone?: unknown }) {
  if (typeof data.studentId !== "string") throw new UserError("Escolha o aluno.");
  await ownership(userId, data.studentId);
  const student = await prisma.student.findUnique({ where: { id: data.studentId }, select: { id: true, userId: true, guardianPhone: true, user: { select: { name: true } } } });
  if (!student) throw new UserError("Aluno não encontrado.");
  const name = typeof data.name === "string" ? data.name.trim().replace(/\s+/g, " ") : student.user.name;
  if (name.length < 2 || name.length > 120) throw new UserError("Escreva o nome do aluno.");
  const phone = data.phone === undefined ? (student.guardianPhone ?? "") : studentPhone(String(data.phone));
  const same = await prisma.student.findFirst({ where: { id: { not: student.id }, guardianPhone: phone, user: { name: { equals: name, mode: "insensitive" } } }, select: { id: true } });
  if (same) throw new UserError("Já existe um aluno com esse nome e esse telefone.");
  // já roda dentro da transação do registro de mudanças (trackedChange)
  await prisma.user.update({ where: { id: student.userId }, data: { name } });
  await prisma.student.update({ where: { id: student.id }, data: { guardianPhone: phone } });
  return { id: student.id, name };
}

/**
 * Desativa o aluno (não entra mais; sai da lista da turma; nada é apagado) ou reativa na turma do professor.
 * Só vale para quem é de turma dele e não tem matrícula ativa com outro professor.
 */
export async function setStudentActiveByTeacher(userId: string, data: { studentId?: unknown; active?: unknown; classId?: unknown }) {
  if (typeof data.studentId !== "string" || typeof data.active !== "boolean") throw new UserError("Pedido inválido.");
  const { mine, activeElsewhere } = await ownership(userId, data.studentId);
  if (activeElsewhere) throw forbidden("Esse aluno também está em turma de outro professor. Peça à direção.");
  if (!data.active) {
    if (!mine.some((r) => r.status === "ACTIVE")) throw new UserError("Esse aluno já está desativado.");
    await setAccountActive("student", data.studentId, false);
    return { ok: true };
  }
  if (typeof data.classId !== "string") throw new UserError("Escolha a turma.");
  await assignedTeacherClass(userId, data.classId);
  const here = mine.find((r) => r.classId === data.classId);
  if (!here) throw forbidden("Esse aluno não é dessa turma.");
  if (here.status === "COMPLETED") throw new UserError("A matrícula dessa turma foi concluída. A direção pode revisar.");
  await setAccountActive("student", data.studentId, true, data.classId);
  // desativar tira o aluno de todas as matrículas; ao voltar, ele também volta para a turma geral
  await prisma.enrollment.updateMany({ where: { studentId: data.studentId, status: "DROPPED", class: { code: ACADEMY_CLASS_CODE } }, data: { status: "ACTIVE" } });
  return { ok: true };
}

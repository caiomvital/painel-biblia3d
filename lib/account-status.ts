import { prisma } from '@/lib/prisma';
import { dropSessionCache } from '@/lib/auth';

export class AccountStatusError extends Error {}

/**
 * Desativa ou reativa um aluno ou professor. Nada é apagado: pontos, presenças, jogos e histórico ficam guardados.
 * Desativar derruba as sessões abertas (sessionVersion) e impede o login. No aluno, as matrículas ativas passam a "Cancelada"
 * (o histórico fica), então ele sai das listas das turmas; para voltar, reative o aluno e escolha a turma.
 */
export async function setAccountActive(kind: 'student' | 'teacher', id: string, active: boolean, classId?: string) {
  const row = kind === 'student'
    ? await prisma.student.findUnique({ where: { id }, select: { userId: true } })
    : await prisma.teacher.findUnique({ where: { id }, select: { userId: true } });
  if (!row) throw new AccountStatusError(kind === 'student' ? 'Aluno não encontrado.' : 'Professor não encontrado.');
  const userId = row.userId;
  if (!active) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { deactivatedAt: new Date(), sessionVersion: { increment: 1 } } });
      if (kind === 'student') await tx.enrollment.updateMany({ where: { studentId: id, status: 'ACTIVE' }, data: { status: 'DROPPED' } });
    });
  } else {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { deactivatedAt: null, sessionVersion: { increment: 1 } } });
      if (kind === 'student' && classId) {
        if (!(await tx.class.findUnique({ where: { id: classId }, select: { id: true } }))) throw new AccountStatusError('Turma não encontrada.');
        await tx.enrollment.upsert({ where: { studentId_classId: { studentId: id, classId } }, update: { status: 'ACTIVE' }, create: { studentId: id, classId, status: 'ACTIVE' } });
      }
    });
  }
  dropSessionCache(userId);
  return { ok: true };
}

/** Última turma do aluno (para sugerir ao reativar). */
export async function lastClassId(studentId: string): Promise<string | null> {
  const e = await prisma.enrollment.findFirst({ where: { studentId }, orderBy: { updatedAt: 'desc' }, select: { classId: true } });
  return e?.classId ?? null;
}

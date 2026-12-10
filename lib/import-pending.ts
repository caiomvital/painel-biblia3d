import { prisma } from './prisma';
import { ACADEMY_CLASS_CODE, createStudentByDirector, moveStudentToClassByDirector, studentPhone } from './academic-service';
import { parseBirthDate } from './kids-service';
import { suggestClasses } from './class-suggest';
import { trackedChange } from './panel-events';
import type { SessionUser } from './auth';

/** Turmas em que se pode cadastrar hoje (sem a Academia e sem as encerradas). */
async function openClasses() {
  const rows = await prisma.class.findMany({
    where: { status: { not: 'FINISHED' }, code: { not: ACADEMY_CLASS_CODE } }, orderBy: { name: 'asc' },
    select: { id: true, name: true, teacher: { select: { user: { select: { name: true } } } } },
  });
  return rows.map((c) => ({ id: c.id, name: c.name, teacher: c.teacher?.user.name ?? '' }));
}

/** Lista de "Não cadastrados", com "Você quis dizer…" para as turmas que não foram achadas. */
export async function listPending() {
  const [items, classes] = await Promise.all([prisma.importPending.findMany({ orderBy: { createdAt: 'asc' }, take: 500 }), openClasses()]);
  const studentIds = items.map((i) => i.studentId).filter((x): x is string => !!x);
  const students = studentIds.length ? await prisma.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, guardianPhone: true, user: { select: { name: true } }, enrollments: { where: { status: 'ACTIVE' }, select: { class: { select: { name: true, code: true } } } } },
  }) : [];
  const byId = new Map(students.map((s) => [s.id, s]));
  return {
    classes,
    items: items.map((i) => {
      const s = i.studentId ? byId.get(i.studentId) : null;
      const sug = i.kind === 'error' && !i.classId ? suggestClasses(i.className, classes) : null;
      return {
        id: i.id, kind: i.kind, name: i.name, phone: i.phone, className: i.className, teacher: i.teacher, guardianName: i.guardianName,
        birthDate: i.birthDate, reason: i.reason, classId: i.classId, createdAt: i.createdAt,
        existing: s ? { name: s.user.name, phoneEnd: (s.guardianPhone ?? '').slice(-4), classes: s.enrollments.filter((e) => e.class.code !== ACADEMY_CLASS_CODE).map((e) => e.class.name) } : null,
        suggestedClassId: sug?.best?.id ?? null,
        options: sug ? sug.options.map((c) => ({ id: c.id, name: c.name })) : [],
      };
    }),
  };
}

export class PendingError extends Error {}

export type PendingAction =
  | { id: string; action: 'discard' }
  | { id: string; action: 'move'; classId?: string }
  | { id: string; action: 'register'; classId?: string; name?: string; phone?: string };

/** Resolve uma pendência: cadastrar (com correções), mover o aluno que já existe, ou descartar. Só a direção chama. */
export async function resolvePending(session: SessionUser, input: PendingAction) {
  const row = await prisma.importPending.findUnique({ where: { id: input.id } });
  if (!row) throw new PendingError('Essa linha já foi resolvida.');

  if (input.action === 'discard') {
    await prisma.importPending.delete({ where: { id: row.id } });
    await prisma.auditLog.create({ data: { actorId: session.id, actorName: session.name, action: 'Linha de importação descartada', entityId: row.id, summary: `Descartado: ${row.name}`.slice(0, 300), reason: null } });
    return { ok: true };
  }

  const classId = input.classId || row.classId;
  if (!classId) throw new PendingError('Escolha a turma.');
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { id: true, name: true, status: true } });
  if (!cls) throw new PendingError('Turma não encontrada.');
  if (cls.status === 'FINISHED') throw new PendingError(`A turma ${cls.name} está encerrada.`);

  if (input.action === 'move') {
    if (!row.studentId) throw new PendingError('Essa linha não tem um aluno existente para mover.');
    await trackedChange(session, 'Aluno trocado de turma (importação)', row.studentId, undefined, () => moveStudentToClassByDirector(row.studentId!, classId));
    await prisma.importPending.delete({ where: { id: row.id } });
    return { ok: true };
  }

  const name = (input.name ?? row.name).replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > 120) throw new PendingError('Nome inválido (de 2 a 120 letras).');
  let phone: string;
  try { phone = studentPhone(input.phone ?? row.phone); } catch { throw new PendingError('Telefone inválido. Use DDD + número, ex.: 81995474295.'); }
  const birth = row.birthDate ? parseBirthDate(row.birthDate) : null;
  if (row.birthDate && !birth) throw new PendingError('Nascimento inválido. Corrija na planilha e importe de novo.');
  try {
    const s = await createStudentByDirector({ name, email: phone, classId, released: true });
    const data: { guardianName?: string; birthDate?: Date } = {};
    if (row.guardianName) data.guardianName = row.guardianName.slice(0, 120);
    if (birth) data.birthDate = birth;
    if (Object.keys(data).length) await prisma.student.update({ where: { id: s.id }, data });
  } catch (e) {
    throw new PendingError(e instanceof Error && e.message ? e.message.slice(0, 160) : 'Não foi possível cadastrar.');
  }
  await prisma.importPending.delete({ where: { id: row.id } });
  await prisma.auditLog.create({ data: { actorId: session.id, actorName: session.name, action: 'Aluno cadastrado a partir de pendência da importação', entityId: row.id, summary: `Cadastrado: ${name} (${cls.name})`.slice(0, 300), reason: null } });
  return { ok: true };
}

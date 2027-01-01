import { prisma } from '@/lib/prisma';
import { secondsToAdd, studiedEnough, TaskError, validateTaskInput, type TaskInput } from '@/lib/task-rules';

type Viewer = { id: string; role: string; name?: string };

/** Turmas que o professor leciona (direção: nenhuma restrição, devolve null). */
async function teacherClassIds(viewer: Viewer): Promise<string[] | null> {
  if (viewer.role === 'DIRETOR') return null;
  if (viewer.role !== 'PROFESSOR') throw new TaskError('Acesso restrito à equipe.', 403);
  const teacher = await prisma.teacher.findUnique({ where: { userId: viewer.id }, select: { id: true } });
  if (!teacher) throw new TaskError('Professor não encontrado.', 403);
  const classes = await prisma.class.findMany({ where: { teacherId: teacher.id }, select: { id: true } });
  return classes.map((c) => c.id);
}

export async function createTask(viewer: Viewer, input: TaskInput) {
  const data = validateTaskInput(input);
  const mine = await teacherClassIds(viewer);
  if (mine) {
    if (!data.classId) throw new TaskError('Escolha a turma da tarefa.');
    if (!mine.includes(data.classId)) throw new TaskError('Essa turma não é sua.', 403);
  } else if (data.classId) {
    const exists = await prisma.class.findUnique({ where: { id: data.classId }, select: { id: true } });
    if (!exists) throw new TaskError('Turma não encontrada.', 404);
  }
  return prisma.task.create({ data: { ...data, createdById: viewer.id }, select: { id: true, title: true } });
}

/** Turmas onde a pessoa pode criar tarefa: as do professor, ou todas as ativas para a direção. */
export async function listStaffClasses(viewer: Viewer) {
  const mine = await teacherClassIds(viewer);
  return prisma.class.findMany({
    where: mine ? { id: { in: mine } } : { status: 'ACTIVE', isTest: false },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
}

/** Tarefas que a pessoa da equipe pode ver, com as entregas esperando revisão. */
export async function listStaffTasks(viewer: Viewer) {
  const mine = await teacherClassIds(viewer);
  const tasks = await prisma.task.findMany({
    where: mine ? { classId: { in: mine } } : {},
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true, title: true, description: true, minMinutes: true, rewardCoins: true, active: true, classId: true,
      class: { select: { name: true } },
      submissions: {
        select: { id: true, status: true, secondsStudied: true, submittedAt: true, note: true, student: { select: { user: { select: { name: true } } } } },
        orderBy: { startedAt: 'asc' },
      },
    },
  });
  return tasks.map((t) => ({
    id: t.id, title: t.title, description: t.description, minMinutes: t.minMinutes, rewardCoins: t.rewardCoins, active: t.active,
    className: t.class?.name ?? 'Todas as turmas',
    counts: {
      studying: t.submissions.filter((s) => s.status === 'TAKEN' || s.status === 'RETURNED').length,
      waiting: t.submissions.filter((s) => s.status === 'SUBMITTED').length,
      done: t.submissions.filter((s) => s.status === 'APPROVED').length,
    },
    pending: t.submissions.filter((s) => s.status === 'SUBMITTED').map((s) => ({
      id: s.id, studentName: s.student.user.name, minutes: Math.round(s.secondsStudied / 60), submittedAt: s.submittedAt,
    })),
  }));
}

export async function setTaskActive(viewer: Viewer, taskId: unknown, active: unknown) {
  if (typeof taskId !== 'string' || typeof active !== 'boolean') throw new TaskError('Pedido inválido.');
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true, classId: true } });
  if (!task) throw new TaskError('Tarefa não encontrada.', 404);
  const mine = await teacherClassIds(viewer);
  if (mine && (!task.classId || !mine.includes(task.classId))) throw new TaskError('Essa tarefa não é da sua turma.', 403);
  await prisma.task.update({ where: { id: taskId }, data: { active } });
  return { ok: true };
}

/** Aprova (e paga as fichas uma única vez) ou devolve a entrega. */
export async function reviewSubmission(viewer: Viewer, submissionId: unknown, action: unknown, note: unknown) {
  if (typeof submissionId !== 'string' || (action !== 'approve' && action !== 'return')) throw new TaskError('Pedido inválido.');
  const text = typeof note === 'string' && note.trim() ? note.trim().slice(0, 300) : null;
  const sub = await prisma.taskSubmission.findUnique({
    where: { id: submissionId },
    select: { id: true, studentId: true, task: { select: { title: true, rewardCoins: true, classId: true } } },
  });
  if (!sub) throw new TaskError('Entrega não encontrada.', 404);
  const mine = await teacherClassIds(viewer);
  if (mine && (!sub.task.classId || !mine.includes(sub.task.classId))) throw new TaskError('Essa entrega não é de uma turma sua.', 403);
  const now = new Date();
  if (action === 'return') {
    const r = await prisma.taskSubmission.updateMany({
      where: { id: sub.id, status: 'SUBMITTED' },
      data: { status: 'RETURNED', note: text, reviewedById: viewer.id, reviewedAt: now, lastPingAt: null },
    });
    if (!r.count) throw new TaskError('Essa entrega já foi vista.', 409);
    return { status: 'RETURNED' as const };
  }
  await prisma.$transaction(async (tx) => {
    const r = await tx.taskSubmission.updateMany({
      where: { id: sub.id, status: 'SUBMITTED' },
      data: { status: 'APPROVED', note: text, reviewedById: viewer.id, reviewedAt: now },
    });
    if (!r.count) throw new TaskError('Essa entrega já foi vista.', 409);
    await tx.coinTransaction.create({
      data: {
        studentId: sub.studentId, type: 'EARNED', amount: sub.task.rewardCoins,
        description: `Tarefa: ${sub.task.title}`, originReference: `TASK_${sub.id}`,
      },
    });
    await tx.student.update({ where: { id: sub.studentId }, data: { coinBalance: { increment: sub.task.rewardCoins } } });
    await tx.auditLog.create({
      data: {
        actorId: viewer.id, actorName: viewer.name || 'Equipe', action: 'Tarefa aprovada', entityId: sub.id,
        summary: `Tarefa "${sub.task.title}" aprovada: ${sub.task.rewardCoins} fichas para o aluno.`,
      },
    });
  });
  return { status: 'APPROVED' as const, coins: sub.task.rewardCoins };
}

// ---- lado do aluno ----

async function studentClassIds(studentId: string): Promise<string[]> {
  const rows = await prisma.enrollment.findMany({ where: { studentId, status: 'ACTIVE' }, select: { classId: true } });
  return rows.map((r) => r.classId);
}

export async function listStudentTasks(studentId: string) {
  const classIds = await studentClassIds(studentId);
  const tasks = await prisma.task.findMany({
    where: { active: true, OR: [{ classId: null }, { classId: { in: classIds } }] },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true, title: true, description: true, minMinutes: true, rewardCoins: true,
      submissions: { where: { studentId }, select: { status: true, secondsStudied: true, note: true } },
    },
  });
  return tasks.map((t) => {
    const s = t.submissions[0];
    return {
      id: t.id, title: t.title, description: t.description, minMinutes: t.minMinutes, rewardCoins: t.rewardCoins,
      status: s?.status ?? null, secondsStudied: s?.secondsStudied ?? 0, note: s?.status === 'RETURNED' ? s.note : null,
    };
  });
}

async function visibleTask(studentId: string, taskId: unknown) {
  if (typeof taskId !== 'string') throw new TaskError('Tarefa inválida.');
  const classIds = await studentClassIds(studentId);
  const task = await prisma.task.findFirst({
    where: { id: taskId, active: true, OR: [{ classId: null }, { classId: { in: classIds } }] },
    select: { id: true, minMinutes: true },
  });
  if (!task) throw new TaskError('Tarefa não encontrada para a sua turma.', 404);
  return task;
}

export async function takeTask(studentId: string, taskId: unknown) {
  const task = await visibleTask(studentId, taskId);
  const now = new Date();
  try {
    await prisma.taskSubmission.create({ data: { taskId: task.id, studentId, status: 'TAKEN', startedAt: now, lastPingAt: now } });
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002') return { ok: true, already: true };
    throw e;
  }
  return { ok: true, already: false };
}

/** O navegador avisa a cada 30 s enquanto a criança estuda com a tela visível. O servidor é quem conta. */
export async function pingTask(studentId: string, taskId: unknown, now = new Date()) {
  const task = await visibleTask(studentId, taskId);
  const sub = await prisma.taskSubmission.findUnique({ where: { taskId_studentId: { taskId: task.id, studentId } } });
  if (!sub) throw new TaskError('Pegue a tarefa primeiro.', 409);
  if (sub.status !== 'TAKEN' && sub.status !== 'RETURNED') return { secondsStudied: sub.secondsStudied, status: sub.status, enough: studiedEnough(sub.secondsStudied, task.minMinutes) };
  const add = secondsToAdd(sub.lastPingAt, now);
  const updated = await prisma.taskSubmission.update({ where: { id: sub.id }, data: { secondsStudied: { increment: add }, lastPingAt: now } });
  return { secondsStudied: updated.secondsStudied, status: updated.status, enough: studiedEnough(updated.secondsStudied, task.minMinutes) };
}

export async function submitTask(studentId: string, taskId: unknown) {
  const task = await visibleTask(studentId, taskId);
  const sub = await prisma.taskSubmission.findUnique({ where: { taskId_studentId: { taskId: task.id, studentId } } });
  if (!sub) throw new TaskError('Pegue a tarefa primeiro.', 409);
  if (sub.status !== 'TAKEN' && sub.status !== 'RETURNED') throw new TaskError('Essa tarefa já foi entregue.', 409);
  if (!studiedEnough(sub.secondsStudied, task.minMinutes)) throw new TaskError('Ainda falta um pouco de tempo de estudo para entregar.', 409);
  const r = await prisma.taskSubmission.updateMany({
    where: { id: sub.id, status: { in: ['TAKEN', 'RETURNED'] } },
    data: { status: 'SUBMITTED', submittedAt: new Date(), lastPingAt: null },
  });
  if (!r.count) throw new TaskError('Essa tarefa já foi entregue.', 409);
  return { ok: true };
}

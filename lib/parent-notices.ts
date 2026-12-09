// Área dos pais: avaliação do aluno (fixada no topo) e avisos da turma/escola. O servidor decide quem pode escrever e o que aparece.
import { prisma } from '@/lib/prisma';
import { classesFor, type Actor } from '@/lib/attitude-service';

export const LIMITS = {
  evaluationItems: 6,
  noticeItems: 5,
  itemChars: 140,
  titleChars: 60,
  /** a Área dos pais mostra só os avisos mais recentes */
  visibleNotices: 7,
  /** quantos avisos o painel de quem escreve lista */
  manageNotices: 30,
} as const;

function forbidden(message: string) {
  return Object.assign(new Error(message), { statusCode: 403 });
}

/** Aceita lista ou texto com um tópico por linha. Tira vazios e repetidos, limita quantidade e tamanho. */
export function cleanItems(input: unknown, max: number): string[] {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/\r?\n/) : [];
  const out: string[] = [];
  for (const r of raw) {
    if (typeof r !== 'string') continue;
    // tira marcadores de lista digitados à mão ("- ", "• ", "* ")
    const t = r.replace(/^[\s\-•*·]+/, '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.itemChars);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

export function cleanTitle(input: unknown): string {
  return typeof input === 'string' ? input.replace(/\s+/g, ' ').trim().slice(0, LIMITS.titleChars) : '';
}

/** O professor só mexe em aluno ativo numa turma dele; a direção, em qualquer turma ativa. */
async function assertStudentAllowed(actor: Actor, studentId: unknown): Promise<string> {
  if (typeof studentId !== 'string' || !studentId) throw new Error('Escolha o aluno.');
  const classIds = (await classesFor(actor)).map((c) => c.id);
  const found = classIds.length
    ? await prisma.enrollment.findFirst({ where: { studentId, classId: { in: classIds }, status: 'ACTIVE' }, select: { id: true } })
    : null;
  if (!found) throw forbidden('Esse aluno não está em uma turma sua.');
  return studentId;
}

export async function noticeSetup(actor: Actor) {
  return {
    classes: await classesFor(actor),
    /** só a direção avisa a escola toda */
    canSchool: actor.role === 'DIRETOR',
    limits: { evaluationItems: LIMITS.evaluationItems, noticeItems: LIMITS.noticeItems, itemChars: LIMITS.itemChars, titleChars: LIMITS.titleChars },
  };
}

export async function getEvaluation(actor: Actor, studentId: unknown) {
  const id = await assertStudentAllowed(actor, studentId);
  const e = await prisma.studentEvaluation.findUnique({ where: { studentId: id }, select: { items: true, updatedAt: true } });
  return { items: e?.items ?? [], updatedAt: e?.updatedAt ?? null };
}

/** Salva a avaliação do aluno (substitui a anterior). Lista vazia apaga. */
export async function saveEvaluation(actor: Actor, studentId: unknown, itemsInput: unknown) {
  const id = await assertStudentAllowed(actor, studentId);
  const items = cleanItems(itemsInput, LIMITS.evaluationItems);
  if (items.length === 0) {
    await prisma.studentEvaluation.deleteMany({ where: { studentId: id } });
    return { ok: true, cleared: true, items: [] as string[] };
  }
  await prisma.studentEvaluation.upsert({
    where: { studentId: id },
    create: { studentId: id, items, authorUserId: actor.id },
    update: { items, authorUserId: actor.id },
  });
  return { ok: true, cleared: false, items };
}

export async function createNotice(actor: Actor, input: { classId?: unknown; title?: unknown; items?: unknown }) {
  const title = cleanTitle(input.title);
  const items = cleanItems(input.items, LIMITS.noticeItems);
  if (!title) throw new Error('Escreva o título do aviso.');
  if (items.length === 0) throw new Error('Escreva pelo menos um tópico no aviso.');
  let classId: string | null = null;
  if (input.classId === null || input.classId === '' || input.classId === undefined || input.classId === 'ALL') {
    if (actor.role !== 'DIRETOR') throw forbidden('Só a direção avisa a escola toda. Escolha uma turma.');
  } else {
    if (typeof input.classId !== 'string') throw new Error('Escolha a turma.');
    const cls = (await classesFor(actor)).find((c) => c.id === input.classId);
    if (!cls) throw forbidden('Essa turma não está disponível para você.');
    classId = cls.id;
  }
  const n = await prisma.parentNotice.create({ data: { classId, title, items, authorUserId: actor.id }, select: { id: true } });
  return { ok: true, id: n.id };
}

/** Avisos para o painel de quem escreve: o professor vê os que ele mesmo criou; a direção vê todos. */
export async function listNotices(actor: Actor) {
  const where = actor.role === 'DIRETOR' ? {} : { authorUserId: actor.id };
  const rows = await prisma.parentNotice.findMany({
    where, orderBy: { createdAt: 'desc' }, take: LIMITS.manageNotices,
    select: { id: true, title: true, items: true, createdAt: true, class: { select: { name: true } } },
  });
  return rows.map((r) => ({ id: r.id, title: r.title, items: r.items, createdAt: r.createdAt, audience: r.class?.name ?? 'Escola toda' }));
}

export async function deleteNotice(actor: Actor, id: unknown) {
  if (typeof id !== 'string' || !id) throw new Error('Aviso não encontrado.');
  const n = await prisma.parentNotice.findUnique({ where: { id }, select: { authorUserId: true } });
  if (!n) throw new Error('Aviso não encontrado.');
  if (actor.role !== 'DIRETOR' && n.authorUserId !== actor.id) throw forbidden('Você só apaga os avisos que você criou.');
  await prisma.parentNotice.delete({ where: { id } });
  return { ok: true };
}

/** O que a Área dos pais mostra ao aluno: a avaliação dele (fixada) e os avisos mais recentes da turma dele ou da escola. */
export async function parentsArea(studentId: string) {
  const [evaluation, enrollments] = await Promise.all([
    prisma.studentEvaluation.findUnique({ where: { studentId }, select: { items: true, updatedAt: true } }),
    prisma.enrollment.findMany({ where: { studentId, status: 'ACTIVE' }, select: { classId: true } }),
  ]);
  const classIds = enrollments.map((e) => e.classId);
  const notices = await prisma.parentNotice.findMany({
    where: { OR: [{ classId: null }, ...(classIds.length ? [{ classId: { in: classIds } }] : [])] },
    orderBy: { createdAt: 'desc' },
    take: LIMITS.visibleNotices,
    select: { id: true, title: true, items: true, createdAt: true },
  });
  return {
    evaluation: evaluation && evaluation.items.length ? { items: evaluation.items, updatedAt: evaluation.updatedAt } : null,
    notices,
  };
}

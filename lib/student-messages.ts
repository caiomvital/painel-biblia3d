// Recados do professor (ou da direção) para um aluno. O servidor decide quem pode escrever para quem e o que o aluno vê.
import { prisma } from '@/lib/prisma';
import { classesFor, type Actor } from '@/lib/attitude-service';
import { UserError } from '@/lib/user-error';

export const MESSAGE_MAX_CHARS = 300;
const MANAGE_LIMIT = 100;
const STUDENT_LIMIT = 30;

type Staff = Actor & { name: string };

function forbidden(message: string) {
  return Object.assign(new UserError(message), { statusCode: 403 });
}

/** Mantém as quebras de linha, tira espaços sobrando e recusa vazio ou longo demais. */
export function cleanMessage(input: unknown): string {
  const text = typeof input === 'string'
    ? input.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    : '';
  if (!text) throw new UserError('Escreva o recado.');
  if (text.length > MESSAGE_MAX_CHARS) throw new UserError(`O recado pode ter até ${MESSAGE_MAX_CHARS} letras.`);
  return text;
}

/** Alunos para quem a pessoa pode escrever: o professor, os das turmas dele; a direção, os de qualquer turma ativa. */
export async function recipients(actor: Actor) {
  const classes = await classesFor(actor);
  const rows = classes.length
    ? await prisma.enrollment.findMany({
        where: { classId: { in: classes.map((c) => c.id) }, status: 'ACTIVE' },
        select: { classId: true, student: { select: { id: true, user: { select: { name: true, deactivatedAt: true } } } } },
      })
    : [];
  const classNames = new Map(classes.map((c) => [c.id, c.name]));
  const byStudent = new Map<string, { id: string; name: string; classes: string[] }>();
  for (const r of rows) {
    if (r.student.user.deactivatedAt) continue;
    const s = byStudent.get(r.student.id) ?? { id: r.student.id, name: r.student.user.name, classes: [] };
    s.classes.push(classNames.get(r.classId) ?? '');
    byStudent.set(s.id, s);
  }
  return [...byStudent.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** O professor vê os recados que ele escreveu; a direção vê todos. */
export async function listSent(actor: Actor) {
  const rows = await prisma.studentMessage.findMany({
    where: actor.role === 'DIRETOR' ? {} : { authorUserId: actor.id },
    orderBy: { createdAt: 'desc' },
    take: MANAGE_LIMIT,
    select: { id: true, text: true, authorName: true, createdAt: true, readAt: true, student: { select: { user: { select: { name: true } } } } },
  });
  return rows.map((r) => ({ id: r.id, text: r.text, authorName: r.authorName, createdAt: r.createdAt, readAt: r.readAt, studentName: r.student.user.name }));
}

export async function sendMessage(actor: Staff, studentId: unknown, textInput: unknown) {
  if (typeof studentId !== 'string' || !studentId) throw new UserError('Escolha o aluno.');
  const text = cleanMessage(textInput);
  if (!(await recipients(actor)).some((s) => s.id === studentId)) throw forbidden('Esse aluno não está em uma turma sua.');
  const m = await prisma.studentMessage.create({ data: { studentId, text, authorUserId: actor.id, authorName: actor.name }, select: { id: true } });
  return { ok: true, id: m.id };
}

/** O professor só mexe nos recados que escreveu; a direção, em qualquer um. */
async function ownMessage(actor: Actor, id: unknown) {
  if (typeof id !== 'string' || !id) throw new UserError('Recado não encontrado.');
  const m = await prisma.studentMessage.findUnique({ where: { id }, select: { id: true, authorUserId: true, text: true } });
  if (!m) throw new UserError('Recado não encontrado.');
  if (actor.role !== 'DIRETOR' && m.authorUserId !== actor.id) throw forbidden('Você só altera os recados que você escreveu.');
  return m;
}

/** Editar o texto faz o recado aparecer de novo para o aluno. */
export async function editMessage(actor: Actor, id: unknown, textInput: unknown) {
  const m = await ownMessage(actor, id);
  const text = cleanMessage(textInput);
  if (text !== m.text) await prisma.studentMessage.update({ where: { id: m.id }, data: { text, readAt: null, editedAt: new Date() } });
  return { ok: true };
}

export async function removeMessage(actor: Actor, id: unknown) {
  const m = await ownMessage(actor, id);
  await prisma.studentMessage.delete({ where: { id: m.id } });
  return { ok: true };
}

/** O que o aluno vê: os recados dele, do mais novo para o mais antigo. */
export async function studentInbox(studentId: string) {
  return prisma.studentMessage.findMany({
    where: { studentId },
    orderBy: { createdAt: 'desc' },
    take: STUDENT_LIMIT,
    select: { id: true, text: true, authorName: true, createdAt: true, editedAt: true, readAt: true },
  });
}

/** O "OK" do aluno. Só vale para a versão que ele viu: se o professor editou nesse meio tempo, o recado continua novo. */
export async function acknowledge(studentId: string, id: unknown, editedAt: unknown) {
  const seen = new Date(typeof editedAt === 'string' ? editedAt : '');
  if (typeof id !== 'string' || !id || Number.isNaN(seen.getTime())) throw new UserError('Recado não encontrado.');
  await prisma.studentMessage.updateMany({ where: { id, studentId, readAt: null, editedAt: seen }, data: { readAt: new Date() } });
  return { ok: true };
}

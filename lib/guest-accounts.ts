import { randomInt, randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { DEMO_EMAIL, DEMO_HOURS, GUEST_PREFIX } from '@/lib/demo';
import { UserError } from '@/lib/user-error';

export type GuestStatus = 'shared' | 'not-started' | 'active' | 'expired' | 'inactive';
export interface GuestAccount { id: string; login: string; name: string; status: GuestStatus; startedAt: string | null; expiresAt: string | null; shared: boolean }

const GUEST_CLASS_CODE = 'B3D-CONVIDADOS';
// sem 0/O, 1/I/l: a senha vai ser ditada ou digitada por um convidado
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Senha curta e fácil de ditar. Só é mostrada uma vez, na tela da direção. */
export function generateGuestPassword(): string {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

function slug(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'visitante';
}

export function guestStatus(row: { email: string; guestStartedAt: Date | null; deactivatedAt: Date | null }, now = Date.now()): { status: GuestStatus; expiresAt: Date | null } {
  if (row.email === DEMO_EMAIL) return { status: 'shared', expiresAt: null };
  if (row.deactivatedAt) return { status: 'inactive', expiresAt: null };
  if (!row.guestStartedAt) return { status: 'not-started', expiresAt: null };
  const expiresAt = new Date(row.guestStartedAt.getTime() + DEMO_HOURS * 3600 * 1000);
  return { status: now > expiresAt.getTime() ? 'expired' : 'active', expiresAt };
}

export async function listGuests(): Promise<GuestAccount[]> {
  const rows = await prisma.user.findMany({
    where: { role: 'ALUNO', email: { startsWith: GUEST_PREFIX } },
    select: { id: true, email: true, name: true, guestStartedAt: true, deactivatedAt: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((r) => {
    const { status, expiresAt } = guestStatus(r);
    return { id: r.id, login: r.email, name: r.name, status, startedAt: r.guestStartedAt?.toISOString() ?? null, expiresAt: expiresAt?.toISOString() ?? null, shared: r.email === DEMO_EMAIL };
  });
}

/** Turma à parte (como a da conta compartilhada), com 3 aulas, para os convidados não aparecerem nas turmas reais. */
async function guestClassId(): Promise<string> {
  const existing = await prisma.class.findUnique({ where: { code: GUEST_CLASS_CODE }, select: { id: true } });
  if (existing) return existing.id;
  let course = await prisma.course.findFirst({ where: { code: 'B3D' } });
  if (!course) course = await prisma.course.create({ data: { code: 'B3D', name: 'Bíblia 3D', workloadHours: 120 } });
  const turma = await prisma.class.create({
    data: { code: GUEST_CLASS_CODE, name: 'Convidados (demonstração)', courseId: course.id, startDate: new Date(), daysOfWeek: 'SAB', durationMinutes: 120, lessonsPerWeek: 1, status: 'ACTIVE', scheduleTime: '08:30 - 10:30', isTest: true },
  });
  const ref = await prisma.class.findUnique({ where: { code: 'B3D-M1' } });
  const itens = ref ? await prisma.classSyllabusItem.findMany({ where: { classId: ref.id }, orderBy: { orderIndex: 'asc' }, take: 3 }) : [];
  const base = itens.length ? itens.map((i) => ({ title: i.title, topics: i.topics })) : [{ title: 'Programação com Blocos (1)', topics: ['Programar é dar ordens ao computador', 'Encaixar os blocos na ordem certa'] }];
  await prisma.classSyllabusItem.createMany({ data: base.map((b, i) => ({ classId: turma.id, orderIndex: i + 1, title: b.title, topics: b.topics })) });
  return turma.id;
}

/** Cria uma conta convidada: só leitura, 24 h a partir do 1º acesso. Devolve o login e a senha (única vez em que aparece). */
export async function createGuest(rawName: string): Promise<{ id: string; login: string; name: string; password: string }> {
  const name = (rawName ?? '').trim().slice(0, 60);
  if (name.length < 2) throw new UserError('Digite um nome para a conta (ex.: Evento Igreja).');
  const classId = await guestClassId();
  const base = GUEST_PREFIX + slug(name);
  let login = base;
  for (let n = 2; await prisma.user.findUnique({ where: { email: login }, select: { id: true } }); n++) login = `${base}${n}`;
  const password = generateGuestPassword();
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({ data: { email: login, name, role: 'ALUNO', passwordHash, mustChangePassword: false, isTest: true } });
    const st = await tx.student.create({
      data: { userId: u.id, registrationNumber: `DEMO-${randomUUID().slice(0, 8).toUpperCase()}`, currentXp: 120, level: 2, coinBalance: 30, guardianName: 'Convidado', profileCompleted: true, accessPending: false, avatar: 'menina' },
    });
    await tx.enrollment.create({ data: { studentId: st.id, classId } });
    return u;
  });
  return { id: user.id, login, name, password };
}

async function guestRow(id: string) {
  const u = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true } });
  if (!u || u.role !== 'ALUNO' || !u.email.startsWith(GUEST_PREFIX)) throw new UserError('Conta de teste não encontrada.');
  return u;
}

/** Recomeça as 24 h: a conta volta a "não iniciada" (o relógio parte do próximo acesso) e quem estava logado sai. */
export async function restartGuest(id: string): Promise<{ id: string; name: string }> {
  const u = await guestRow(id);
  if (u.email === DEMO_EMAIL) throw new UserError('A conta compartilhada conta as 24 horas por navegador; não dá para reiniciar por aqui.');
  await prisma.user.update({ where: { id }, data: { guestStartedAt: null, deactivatedAt: null, sessionVersion: { increment: 1 } } });
  return { id, name: u.name };
}

/** Nova senha aleatória (aparece uma vez); a senha antiga deixa de valer e quem estava logado sai. */
export async function resetGuestPassword(id: string): Promise<{ id: string; name: string; login: string; password: string }> {
  const u = await guestRow(id);
  const password = generateGuestPassword();
  await prisma.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10), mustChangePassword: false, sessionVersion: { increment: 1 } } });
  return { id, name: u.name, login: u.email, password };
}

import { parseCover } from '@/lib/game-cover';
import { prisma } from '@/lib/prisma';
import { projectSlugBase, uniqueSlug } from '@/lib/slug';
import { gameHtmlAllowedHere } from '@/lib/probe-guard';
import { ACADEMY_CLASS_CODE } from '@/lib/academic-service';
import { scanGameHtml, scanMessage, looksLikeHtml } from '@/lib/game-scan';

export const MAX_SITE_HTML = 40_000_000;

export const PROJECT_KINDS = ['SITE', 'APP', 'JOGO'] as const;
export type ProjectKind = (typeof PROJECT_KINDS)[number];

/** Endereço livre para este aluno e este título (confere jogos e trabalhos). */
export async function freeSlug(authorName: string, title: string, phone?: string | null): Promise<string> {
  const base = projectSlugBase(authorName, title, phone);
  const [games, projects] = await Promise.all([
    prisma.game.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } }),
    prisma.project.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } }),
  ]);
  const used = new Set([...games, ...projects].map((r) => r.slug));
  return uniqueSlug(base, (s) => used.has(s));
}

/** Só aceita link https (nunca javascript:, data: ou http solto). */
export function safeHttpsUrl(value: unknown): string {
  const raw = String(value ?? '').trim();
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error('O link não é válido. Cole o endereço completo, começando com https://'); }
  if (u.protocol !== 'https:') throw new Error('O link precisa começar com https://');
  if (raw.length > 500) throw new Error('O link é grande demais.');
  return u.toString();
}

export interface StaffSession { id: string; role: string }

/** Alunos que o funcionário pode escolher: o professor, os das suas turmas; a direção, todos. */
export async function searchStudentsForStaff(session: StaffSession, q: string) {
  const text = q.trim();
  if (text.length < 2) return [];
  const digits = text.replace(/\D/g, '');
  let idFilter: { id: { in: string[] } } | Record<string, never> = {};
  if (session.role === 'PROFESSOR') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.id }, select: { id: true } });
    if (!teacher) return [];
    const rows = await prisma.enrollment.findMany({ where: { class: { teacherId: teacher.id } }, select: { studentId: true } });
    idFilter = { id: { in: Array.from(new Set(rows.map((r) => r.studentId))) } };
  }
  const rows = await prisma.student.findMany({
    where: {
      ...idFilter,
      user: { deactivatedAt: null },
      OR: [
        { user: { name: { contains: text, mode: 'insensitive' } } },
        ...(digits.length >= 4 ? [{ guardianPhone: { endsWith: digits.slice(-8) } }] : []),
      ],
    },
    select: { id: true, guardianPhone: true, user: { select: { name: true } }, enrollments: { where: { status: 'ACTIVE' }, orderBy: { enrolledAt: 'asc' }, take: 1, select: { class: { select: { name: true } } } } },
    take: 20,
  });
  return rows
    .map((r) => ({ id: r.id, name: r.user.name, phoneEnd: r.guardianPhone ? r.guardianPhone.replace(/\D/g, '').slice(-4) : null, className: r.enrollments[0]?.class.name ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Turma do trabalho. Padrão: a turma do dia do aluno. Com `onlyAcademy`, só a turma geral Bíblia 3D.
 * Se o aluno não tem turma do dia, cai na turma geral.
 */
export async function resolveProjectClass(studentId: string, onlyAcademy: boolean): Promise<string | null> {
  const rows = await prisma.enrollment.findMany({
    where: { studentId, status: 'ACTIVE' },
    orderBy: { enrolledAt: 'asc' },
    select: { classId: true, class: { select: { code: true } } },
  });
  const academy = rows.find((r) => r.class.code === ACADEMY_CLASS_CODE)?.classId ?? null;
  const own = rows.find((r) => r.class.code !== ACADEMY_CLASS_CODE)?.classId ?? null;
  if (onlyAcademy) {
    if (!academy) throw new Error('Esse aluno não está na turma geral Bíblia 3D.');
    return academy;
  }
  return own ?? academy;
}

export async function createProject(session: StaffSession, input: { studentId: unknown; title: unknown; description?: unknown; kind: unknown; url?: unknown; html?: unknown; cover?: unknown; onlyAcademy?: unknown }) {
  const title = String(input.title ?? '').trim();
  if (title.length < 3 || title.length > 60) throw new Error('Dê um título ao trabalho (de 3 a 60 letras).');
  const description = typeof input.description === 'string' ? input.description.trim().slice(0, 200) || null : null;
  const kind = String(input.kind ?? 'SITE').toUpperCase();
  if (!(PROJECT_KINDS as readonly string[]).includes(kind)) throw new Error('Escolha site, app ou jogo.');
  // site enviado como arquivo .html: o painel hospeda; senão, vale o link (compatível com o que já existia)
  const html = typeof input.html === 'string' && input.html ? input.html : null;
  let url = '';
  if (html) {
    if (kind !== 'SITE') throw new Error('Arquivo HTML aqui só para site.');
    if (html.length < 20) throw new Error('O arquivo do site está vazio.');
    if (html.length > MAX_SITE_HTML) throw new Error('O site é grande demais (máximo de 40 MB).');
    if (!looksLikeHtml(html)) throw new Error('Só aceitamos arquivo HTML (.html). Esse arquivo não parece uma página HTML.');
    if (!gameHtmlAllowedHere(html)) throw new Error('Esse conteúdo não é permitido.');
    const scan = scanGameHtml(html);
    if (!scan.ok) throw new Error(scanMessage(scan));
  } else url = safeHttpsUrl(input.url);
  const cover = parseCover(input.cover);
  const studentId = String(input.studentId ?? '');
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, guardianPhone: true, user: { select: { name: true } } } });
  if (!student) throw new Error('Escolha o aluno.');
  if (session.role === 'PROFESSOR') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: session.id }, select: { id: true } });
    const ok = teacher && (await prisma.enrollment.findFirst({ where: { studentId, class: { teacherId: teacher.id } }, select: { id: true } }));
    if (!ok) throw new Error('Esse aluno não é de nenhuma das suas turmas.');
  }
  const classId = await resolveProjectClass(student.id, input.onlyAcademy === true);
  const slug = await freeSlug(student.user.name, title, student.guardianPhone);
  const project = await prisma.project.create({ data: { slug, title, description, kind, url, html, authorName: student.user.name, authorStudentId: student.id, classId, createdByUserId: session.id, ...(cover ? { coverImage: new Uint8Array(cover.data), coverMime: cover.mime } : {}) } });
  return project;
}

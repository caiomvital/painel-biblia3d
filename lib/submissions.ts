import { prisma } from '@/lib/prisma';
import { teacherStudentIds } from '@/lib/teacher-games';

export type StaffRef = { id: string; role: string };

export type Submission = {
  key: string;
  kind: 'SITE' | 'APP' | 'JOGO';
  title: string;
  authorName: string;
  /** aluno autor, quando o trabalho está ligado a um (permite mandar recado) */
  studentId: string | null;
  sentBy: string;
  createdAt: string;
  href: string;
  cover: string | null;
  /** Só para jogo: PENDING / APPROVED / REJECTED. */
  status?: string;
};

const LIMIT = 200;

/** Trabalhos enviados (sites, apps e jogos). Direção vê tudo; o professor vê os dos alunos das suas turmas e os que ele mesmo enviou. */
export async function listSubmissions(staff: StaffRef, q?: string): Promise<Submission[]> {
  const ids = staff.role === 'PROFESSOR' ? await teacherStudentIds(staff.id) : null;
  const text = (q ?? '').trim();
  const matchText = text ? { OR: [{ title: { contains: text, mode: 'insensitive' as const } }, { authorName: { contains: text, mode: 'insensitive' as const } }] } : {};
  const projectScope = ids ? { OR: [{ createdByUserId: staff.id }, { authorStudentId: { in: ids } }] } : {};
  const gameScope = ids ? { OR: [{ authorUserId: staff.id }, { authorStudentId: { in: ids } }] } : {};
  const [projects, games] = await Promise.all([
    prisma.project.findMany({
      where: { AND: [projectScope, matchText] }, orderBy: { createdAt: 'desc' }, take: LIMIT,
      select: { id: true, slug: true, title: true, kind: true, authorName: true, authorStudentId: true, createdByUserId: true, createdAt: true, coverMime: true },
    }),
    prisma.game.findMany({
      where: { AND: [gameScope, matchText, { slug: { not: null } }] }, orderBy: { createdAt: 'desc' }, take: LIMIT,
      select: { id: true, slug: true, title: true, authorName: true, authorStudentId: true, authorUserId: true, createdAt: true, coverMime: true, coverUrl: true, status: true },
    }),
  ]);
  const userIds = Array.from(new Set([...projects.map((p) => p.createdByUserId), ...games.map((g) => g.authorUserId).filter((x): x is string => !!x)]));
  const users = userIds.length ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }) : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name]));
  const out: Submission[] = [
    ...projects.map((p) => ({
      key: `p-${p.id}`, kind: (p.kind === 'APP' || p.kind === 'JOGO' ? p.kind : 'SITE') as Submission['kind'], title: p.title, authorName: p.authorName, studentId: p.authorStudentId,
      sentBy: nameOf.get(p.createdByUserId) ?? '', createdAt: p.createdAt.toISOString(), href: `/${p.slug}`, cover: p.coverMime ? `/api/p/${p.slug}/cover` : null,
    })),
    ...games.map((g) => ({
      key: `g-${g.id}`, kind: 'JOGO' as const, title: g.title, authorName: g.authorName, studentId: g.authorStudentId, sentBy: (g.authorUserId && nameOf.get(g.authorUserId)) || '',
      createdAt: g.createdAt.toISOString(), href: `/api/games/${g.id}/play`, cover: g.coverMime ? `/api/games/${g.id}/cover` : g.coverUrl, status: g.status,
    })),
  ];
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, LIMIT);
}

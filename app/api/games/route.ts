import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { maskGameAuthorForStudent } from '@/lib/privacy-mask';
import { LEGACY_RATINGS } from '@/lib/legacy-ratings';

/** Média, quantidade de notas e a nota do próprio aluno, por jogo. */
async function ratingStats(ids: string[], studentId: string | undefined) {
  const out = new Map<string, { rating: number; ratings: number; mine: number }>();
  if (!ids.length) return out;
  const rows = await prisma.gameRating.groupBy({ by: ['gameId'], where: { gameId: { in: ids } }, _avg: { stars: true }, _count: true });
  for (const r of rows) out.set(r.gameId, { rating: r._avg.stars ?? 0, ratings: r._count, mine: 0 });
  if (studentId) {
    const mine = await prisma.gameRating.findMany({ where: { gameId: { in: ids }, studentId }, select: { gameId: true, stars: true } });
    for (const m of mine) { const e = out.get(m.gameId) ?? { rating: 0, ratings: 0, mine: 0 }; e.mine = m.stars; out.set(m.gameId, e); }
  }
  return out;
}

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const studentId = session.role === 'ALUNO' ? session.studentId : undefined;
  // Públicos = o autor pediu e a equipe aprovou. O jogo do próprio aluno aparece em "mine", nunca aqui.
  const games = await prisma.game.findMany({
    where: { status: 'APPROVED', isPublic: true, ...(studentId ? { OR: [{ authorStudentId: null }, { authorStudentId: { not: studentId } }] } : {}) },
    orderBy: { createdAt: 'asc' },
    select: { id: true, title: true, description: true, authorName: true, authorStudentId: true, plays: true, externalUrl: true, coverUrl: true, slug: true },
  });
  const stats = await ratingStats([...games.map((g) => g.id)], studentId);
  let mine: { id: string; title: string; description: string | null; status: string; isPublic: boolean; plays: number; coverUrl: string | null; rating?: number; ratings?: number }[] = [];
  if (studentId) {
    mine = await prisma.game.findMany({
      where: { authorStudentId: studentId },
      orderBy: { createdAt: 'desc' }, select: { id: true, title: true, description: true, status: true, isPublic: true, plays: true, coverUrl: true },
    });
    const mst = await ratingStats(mine.map((g) => g.id), undefined);
    mine = mine.map((g) => ({ ...g, rating: mst.get(g.id)?.rating ?? 0, ratings: mst.get(g.id)?.ratings ?? 0 }));
  }
  // Sites e apps enviados pelo professor/direção em nome do aluno também aparecem em "Meus jogos".
  const sites = studentId
    ? (await prisma.project.findMany({ where: { authorStudentId: studentId }, orderBy: { createdAt: 'desc' }, select: { slug: true, title: true, description: true, kind: true, coverMime: true } }))
        .map((p) => ({ slug: p.slug, title: p.title, description: p.description, kind: p.kind, cover: p.coverMime ? `/api/p/${p.slug}/cover` : null }))
    : [];
  // Para alunos: autor só pelo primeiro nome. Equipe vê o nome completo.
  const legacyOf = new Map(games.map((g) => [g.id, g.slug ? LEGACY_RATINGS[g.slug] : undefined]));
  const visible = (session.role === 'ALUNO'
    ? games.map(maskGameAuthorForStudent)
    : games.map(({ authorStudentId: _omit, ...rest }) => rest)).map(({ slug: _slug, ...rest }: { slug?: string | null } & Record<string, unknown>) => rest as any);
  // jogo antigo: as avaliações de antes do painel entram na média e na contagem (junto com as novas dos alunos)
  const withStats = visible.map((g: any) => {
    const s = stats.get(g.id); const old = legacyOf.get(g.id);
    const n = s?.ratings ?? 0; const sum = (s?.rating ?? 0) * n;
    const total = n + (old?.count ?? 0);
    return { ...g, rating: total ? (sum + (old ? old.avg * old.count : 0)) / total : 0, ratings: total, myStars: s?.mine ?? 0 };
  });
  return NextResponse.json({ games: withStats, mine, sites });
}

const ONLY_TEACHER = 'Os jogos são colocados no ar pelo professor. Mande o seu jogo para ele por e-mail ou WhatsApp.';

/** O aluno não envia jogo pelo sistema: manda ao professor (e-mail ou WhatsApp), que publica com o nome do aluno. */
export async function POST() {
  return NextResponse.json({ error: ONLY_TEACHER }, { status: 403 });
}
export async function PATCH() {
  return NextResponse.json({ error: ONLY_TEACHER }, { status: 403 });
}

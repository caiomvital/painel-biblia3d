import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { awardPoints } from '@/lib/kids-service';

/** Quem dá a estrela ganha 2 pontos; o dono do jogo ganha 10. Cada aluno rende isso uma vez por jogo (trocar a nota não paga de novo). Só XP, sem fichas. */
const RATER_POINTS = 2;
const OWNER_POINTS = 10;
/** Depois de votar num jogo, o aluno só pode mudar a nota depois de 7 dias. */
const VOTE_LOCK_MS = 7 * 86_400_000;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Só os alunos dão estrelas.' }, { status: 403 });
  const { id } = await ctx.params;
  const body = await req.json().catch(() => null);
  const stars = Number(body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return NextResponse.json({ error: 'Escolha de 1 a 5 estrelas.' }, { status: 400 });
  const game = await prisma.game.findUnique({ where: { id }, select: { id: true, title: true, status: true, isPublic: true, authorStudentId: true } });
  if (!game || game.status !== 'APPROVED' || !game.isPublic) return NextResponse.json({ error: 'Este jogo não está disponível.' }, { status: 404 });
  if (game.authorStudentId === session.studentId) return NextResponse.json({ error: 'Você não pode dar estrela ao seu próprio jogo.' }, { status: 403 });
  const studentId = session.studentId;
  // Um voto por jogo a cada 7 dias: a nota só pode ser trocada depois disso.
  const previous = await prisma.gameRating.findUnique({ where: { gameId_studentId: { gameId: id, studentId } }, select: { updatedAt: true } });
  if (previous) {
    const left = previous.updatedAt.getTime() + VOTE_LOCK_MS - Date.now();
    if (left > 0) {
      const days = Math.ceil(left / 86_400_000);
      return NextResponse.json({ error: `Você já votou neste jogo. Dá para mudar a nota em ${days} ${days === 1 ? 'dia' : 'dias'}.` }, { status: 429 });
    }
  }
  await prisma.gameRating.upsert({
    where: { gameId_studentId: { gameId: id, studentId } },
    create: { gameId: id, studentId, stars }, update: { stars },
  });
  // awardPoints é idempotente pela referência: só paga na primeira nota.
  const gave = await awardPoints(studentId, RATER_POINTS, `Estrela no jogo ${game.title}`, `GAMERATE_${id}`, 'ACTIVITY', { coins: 0 });
  if (game.authorStudentId) await awardPoints(game.authorStudentId, OWNER_POINTS, `Estrela no seu jogo ${game.title}`, `GAMERATED_${id}_${studentId}`, 'ACTIVITY', { coins: 0 });
  const agg = await prisma.gameRating.aggregate({ where: { gameId: id }, _avg: { stars: true }, _count: true });
  return NextResponse.json({ ok: true, gave, myStars: stars, rating: agg._avg.stars ?? 0, ratings: agg._count });
}

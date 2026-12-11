import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { canReviewGame } from '@/lib/game-review';

/** Capa do jogo. Só jogos aprovados e públicos entregam a imagem; quem revisa (direção, professor da turma) vê também a dos pendentes. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const g = await prisma.game.findUnique({ where: { id }, select: { coverImage: true, coverMime: true, status: true, isPublic: true, authorStudentId: true } });
  if (!g?.coverImage || !g.coverMime) return new NextResponse(null, { status: 404 });
  const open = g.status === 'APPROVED' && g.isPublic;
  if (!open && !(await canReviewGame(await getSession(), g))) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(g.coverImage), {
    headers: { 'Content-Type': g.coverMime, 'Cache-Control': open ? 'public, max-age=3600' : 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

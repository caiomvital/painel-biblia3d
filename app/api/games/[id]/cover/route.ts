import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Capa do jogo. Só jogos aprovados e públicos entregam a imagem. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const g = await prisma.game.findUnique({ where: { id }, select: { coverImage: true, coverMime: true, status: true, isPublic: true } });
  if (!g?.coverImage || !g.coverMime || g.status !== 'APPROVED' || !g.isPublic) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(g.coverImage), {
    headers: { 'Content-Type': g.coverMime, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
}

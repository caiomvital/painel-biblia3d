import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/** Capa de um trabalho pelo endereço público: site (ou app) enviado por professor, ou jogo aprovado e público. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return new NextResponse(null, { status: 404 });
  let cover: { coverImage: Uint8Array | null; coverMime: string | null } | null = null;
  const game = await prisma.game.findUnique({ where: { slug }, select: { coverImage: true, coverMime: true, status: true, isPublic: true } });
  if (game) {
    if (game.status === 'APPROVED' && game.isPublic) cover = game;
  } else {
    cover = await prisma.project.findUnique({ where: { slug }, select: { coverImage: true, coverMime: true } });
  }
  if (!cover?.coverImage || !cover.coverMime) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(cover.coverImage), {
    headers: { 'Content-Type': cover.coverMime, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { gameHtmlAllowedHere } from '@/lib/probe-guard';
import { injectGameShim } from '@/lib/game-shim';

// Mesmo isolamento do jogo dentro do painel: sem acesso à conta e sem rede.
const GAME_CSP =
  "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; " +
  "img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; " +
  "frame-ancestors 'self'";

function page(message: string, status: number) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
    `<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#15123a;color:#f6f4ff;font:600 20px/1.4 system-ui,sans-serif;text-align:center;padding:24px"><p>${message}</p></body></html>`;
  return new NextResponse(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': GAME_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}

/** Página pública do jogo (sem login): só jogos aprovados e públicos. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const game = await prisma.game.findUnique({ where: { slug } });
  if (!game || game.status !== 'APPROVED' || !game.isPublic || game.externalUrl || !gameHtmlAllowedHere(game.html)) return page('Este jogo não está disponível agora.', 404);
  prisma.game.update({ where: { id: game.id }, data: { plays: { increment: 1 } } }).catch(() => undefined);
  return new NextResponse(injectGameShim(game.html), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': GAME_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { gameHtmlAllowedHere } from '@/lib/probe-guard';

// Site de aluno enviado como arquivo HTML: roda isolado (sem acesso à conta e sem chamadas de rede).
// Diferente do jogo, aceita imagens, fontes e estilos de endereços https (sites costumam usar).
const SITE_CSP =
  "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https:; " +
  "img-src data: blob: https:; media-src data: blob: https:; font-src data: https:; connect-src 'none'; form-action 'none'; base-uri 'none'; " +
  "frame-ancestors 'self'";

function notFound() {
  const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#15123a;color:#f6f4ff;font:600 20px/1.4 system-ui,sans-serif;text-align:center;padding:24px">Este site não está disponível agora.</body></html>';
  return new NextResponse(html, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': SITE_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}

/** Página pública do site (sem login). */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return notFound();
  const project = await prisma.project.findUnique({ where: { slug }, select: { html: true } });
  if (!project?.html || !gameHtmlAllowedHere(project.html)) return notFound();
  return new NextResponse(project.html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': SITE_CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

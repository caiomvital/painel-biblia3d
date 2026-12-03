import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createProject, searchStudentsForStaff } from '@/lib/project-service';

async function staff() {
  const s = await getSession();
  return s && (s.role === 'PROFESSOR' || s.role === 'DIRETOR') ? s : null;
}

/** ?q=: busca alunos pelo nome ou pelo telefone do responsável (irmãos aparecem juntos). Sem q: os trabalhos que esta pessoa cadastrou. */
export async function GET(req: NextRequest) {
  const s = await staff();
  if (!s) return NextResponse.json({ error: 'Acesso restrito ao corpo docente.' }, { status: 403 });
  const q = req.nextUrl.searchParams.get('q');
  if (q !== null) return NextResponse.json({ students: await searchStudentsForStaff(s, q) });
  const [projects, games] = await Promise.all([
    prisma.project.findMany({ where: { createdByUserId: s.id }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, slug: true, title: true, kind: true, authorName: true } }),
    prisma.game.findMany({ where: { authorUserId: s.id, slug: { not: null } }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, slug: true, title: true, authorName: true } }),
  ]);
  return NextResponse.json({ projects, games });
}

export async function POST(req: NextRequest) {
  const s = await staff();
  if (!s) return NextResponse.json({ error: 'Acesso restrito ao corpo docente.' }, { status: 403 });
  try {
    const body = await req.json();
    const project = await createProject(s, body);
    return NextResponse.json({ id: project.id, slug: project.slug });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Não foi possível cadastrar.' }, { status: 400 });
  }
}

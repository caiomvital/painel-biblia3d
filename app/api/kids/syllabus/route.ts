import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Conteúdo programático do curso em que o aluno está matriculado (para os pais). */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  const rows = await prisma.enrollment.findMany({
    where: { studentId: session.studentId, status: 'ACTIVE' },
    select: { class: { select: { course: { select: { id: true, name: true, modules: { orderBy: { orderIndex: 'asc' }, select: { title: true, description: true, topics: true } } } } } } },
  });
  const seen = new Set<string>();
  const courses = rows.map((r) => r.class.course).filter((c) => !seen.has(c.id) && seen.add(c.id));
  return NextResponse.json({ courses });
}

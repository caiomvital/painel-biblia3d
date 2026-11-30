import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

/** Conteúdo programático para os pais: o da turma do aluno; se a turma ainda não tem o seu, o do curso. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  const rows = await prisma.enrollment.findMany({
    where: { studentId: session.studentId, status: 'ACTIVE' },
    select: { class: { select: {
      id: true, name: true,
      syllabus: { orderBy: { orderIndex: 'asc' }, select: { title: true, topics: true } },
      course: { select: { id: true, name: true, modules: { orderBy: { orderIndex: 'asc' }, select: { title: true, description: true, topics: true } } } },
    } } },
  });
  const seen = new Set<string>();
  const courses = rows.flatMap((r) => {
    const c = r.class;
    if (c.syllabus.length > 0) return [{ id: `turma-${c.id}`, name: c.name, modules: c.syllabus.map((m) => ({ title: m.title, description: null, topics: m.topics })) }];
    return [c.course];
  }).filter((c) => !seen.has(c.id) && seen.add(c.id));
  return NextResponse.json({ courses });
}

import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { cleanSyllabus } from '@/lib/syllabus';

async function staff() {
  const s = await getSession();
  return s && (s.role === 'PROFESSOR' || s.role === 'DIRETOR') ? s : null;
}

/** Cursos que a pessoa pode editar: a direção, todos; o professor, os das suas turmas. */
async function allowedCourseIds(s: { id: string; role: string }): Promise<string[] | 'all'> {
  if (s.role === 'DIRETOR') return 'all';
  const teacher = await prisma.teacher.findUnique({ where: { userId: s.id } });
  if (!teacher) return [];
  const classes = await prisma.class.findMany({ where: { teacherId: teacher.id }, select: { courseId: true } });
  return [...new Set(classes.map((c) => c.courseId))];
}

export async function GET() {
  const s = await staff();
  if (!s) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 });
  const ids = await allowedCourseIds(s);
  const courses = await prisma.course.findMany({
    where: ids === 'all' ? {} : { id: { in: ids } },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, modules: { orderBy: { orderIndex: 'asc' }, select: { title: true, description: true, topics: true } } },
  });
  return NextResponse.json({ courses });
}

/** Troca a lista de módulos de um curso pela que foi enviada (a ordem enviada vira a ordem da tela). */
export async function PUT(req: NextRequest) {
  const s = await staff();
  if (!s) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 });
  try {
    const body = await req.json();
    const courseId = String(body.courseId ?? '');
    const ids = await allowedCourseIds(s);
    if (!courseId || (ids !== 'all' && !ids.includes(courseId))) throw new Error('Esse curso não é das suas turmas.');
    const modules = cleanSyllabus(body);
    await prisma.$transaction([
      prisma.courseModule.deleteMany({ where: { courseId } }),
      prisma.courseModule.createMany({ data: modules.map((m, i) => ({ courseId, orderIndex: i + 1, title: m.title, description: m.description, topics: m.topics })) }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Não foi possível salvar.' }, { status: 400 });
  }
}

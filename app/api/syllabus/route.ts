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

/** Turmas que a pessoa pode editar: a direção, todas as ativas; o professor, as suas. */
async function allowedClassIds(s: { id: string; role: string }): Promise<string[] | 'all'> {
  if (s.role === 'DIRETOR') return 'all';
  const teacher = await prisma.teacher.findUnique({ where: { userId: s.id } });
  if (!teacher) return [];
  const classes = await prisma.class.findMany({ where: { teacherId: teacher.id }, select: { id: true } });
  return classes.map((c) => c.id);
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
  const cids = await allowedClassIds(s);
  const classes = await prisma.class.findMany({
    where: { ...(cids === 'all' ? {} : { id: { in: cids } }), status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, syllabus: { orderBy: { orderIndex: 'asc' }, select: { title: true, topics: true } } },
  });
  return NextResponse.json({ courses, classes: classes.map((c) => ({ id: c.id, name: c.name, modules: c.syllabus.map((m) => ({ title: m.title, description: null, topics: m.topics })) })) });
}

/** Troca a lista de módulos de um curso pela que foi enviada (a ordem enviada vira a ordem da tela). */
export async function PUT(req: NextRequest) {
  const s = await staff();
  if (!s) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 });
  try {
    const body = await req.json();
    const classId = String(body.classId ?? '');
    if (classId) {
      const cids = await allowedClassIds(s);
      if (cids !== 'all' && !cids.includes(classId)) throw new Error('Essa turma não é sua.');
      if (!(await prisma.class.findUnique({ where: { id: classId }, select: { id: true } }))) throw new Error('Turma não encontrada.');
      const items = cleanSyllabus(body);
      await prisma.$transaction([
        prisma.classSyllabusItem.deleteMany({ where: { classId } }),
        prisma.classSyllabusItem.createMany({ data: items.map((m, i) => ({ classId, orderIndex: i + 1, title: m.title, topics: m.topics })) }),
      ]);
      return NextResponse.json({ ok: true });
    }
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

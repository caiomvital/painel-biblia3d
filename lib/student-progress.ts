// Ficha de progresso do aluno para professor e direção: presença, notas, tópicos das aulas, atitudes, pontos e trabalhos.
// Só leitura. "Ponto de atenção" é registro privado da equipe: por isso esta ficha nunca é exposta ao aluno.
import { prisma } from '@/lib/prisma';
import { attitudeByCode } from '@/lib/attitudes';
import { brazilDay } from '@/lib/kids-service';
import { summarizeUsage } from '@/lib/usage-report';

export class ProgressAccessError extends Error {
  constructor(message: string, public statusCode: number) { super(message); }
}

const dayOf = (d: Date) => d.toISOString().slice(0, 10);

/** Segunda-feira da semana de uma data AAAA-MM-DD (para agrupar atitudes por semana). */
export function weekStart(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return dayOf(d);
}

/** Pontos de presença: % de aulas em que veio, só contando aulas com chamada feita (presente, falta ou justificada). */
export function attendanceRate(rows: { status: string }[]): number | null {
  const counted = rows.filter((r) => r.status === 'PRESENT' || r.status === 'ABSENT' || r.status === 'EXCUSED');
  if (counted.length === 0) return null;
  return Math.round((counted.filter((r) => r.status === 'PRESENT').length / counted.length) * 100);
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

async function assertCanView(viewer: { id: string; role: string }, studentId: string) {
  if (viewer.role === 'DIRETOR') return;
  if (viewer.role !== 'PROFESSOR') throw new ProgressAccessError('Acesso restrito à equipe.', 403);
  const teacher = await prisma.teacher.findUnique({ where: { userId: viewer.id }, select: { id: true } });
  const link = teacher && await prisma.enrollment.findFirst({ where: { studentId, class: { teacherId: teacher.id } }, select: { id: true } });
  if (!link) throw new ProgressAccessError('Esse aluno não é de uma turma sua.', 403);
}

export async function getStudentProgress(viewer: { id: string; role: string }, studentId: unknown) {
  if (typeof studentId !== 'string' || !studentId) throw new ProgressAccessError('Escolha o aluno.', 400);
  await assertCanView(viewer, studentId);
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true, currentXp: true, level: true, dailyLimitMinutes: true,
      user: { select: { name: true } },
      enrollments: { select: { classId: true, enrolledAt: true, status: true, class: { select: { name: true } } } },
    },
  });
  if (!student) throw new ProgressAccessError('Aluno não encontrado.', 404);
  const classIds = student.enrollments.map((e) => e.classId);
  const since = new Date(Date.now() - 180 * 86400_000);

  const [attendances, reports, checks, attitudes, points, games, projects, usageRows] = await Promise.all([
    prisma.attendance.findMany({
      where: { studentId, lesson: { date: { gte: since } } },
      select: { status: true, grade: true, lesson: { select: { date: true, title: true } } },
      orderBy: { lesson: { date: 'asc' } },
    }),
    prisma.lessonReport.findMany({ where: { classId: { in: classIds }, day: { gte: dayOf(since) } }, select: { id: true, day: true, title: true, topics: true }, orderBy: { day: 'asc' } }),
    prisma.lessonCheck.findMany({ where: { studentId }, select: { reportId: true, checked: true } }),
    prisma.attitude.findMany({ where: { studentId, day: { gte: dayOf(since) } }, select: { kind: true, code: true, note: true, day: true }, orderBy: { day: 'asc' } }),
    prisma.pointTransaction.findMany({ where: { studentId, createdAt: { gte: since } }, select: { amount: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
    prisma.game.findMany({ where: { authorStudentId: studentId }, select: { title: true, status: true, isPublic: true, classId: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.project.findMany({ where: { authorStudentId: studentId }, select: { title: true, kind: true, classId: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.studentDailyUsage.findMany({ where: { studentId, day: { gte: dayOf(since) } }, select: { day: true, seconds: true } }),
  ]);
  const projectClasses = new Map((await prisma.class.findMany({ where: { id: { in: [...new Set([...projects, ...games].flatMap((p) => (p.classId ? [p.classId] : [])))] } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));

  const lessons = attendances.map((a) => ({ day: dayOf(a.lesson.date), title: a.lesson.title, status: a.status, grade: a.grade }));
  const grades = lessons.filter((l) => l.grade !== null).map((l) => l.grade as number);

  const checked = new Map(checks.map((c) => [c.reportId, c.checked.length]));
  const topics = reports
    .filter((r) => r.topics.length > 0)
    .map((r) => ({ day: r.day, title: r.title, total: r.topics.length, done: Math.min(checked.get(r.id) ?? 0, r.topics.length) }));
  const topicsTotal = topics.reduce((n, t) => n + t.total, 0);
  const topicsDone = topics.reduce((n, t) => n + t.done, 0);

  const weeks = new Map<string, { week: string; positive: number; attention: number }>();
  for (const a of attitudes) {
    const w = weekStart(a.day);
    const row = weeks.get(w) ?? { week: w, positive: 0, attention: 0 };
    if (a.kind === 'POSITIVE') row.positive++; else row.attention++;
    weeks.set(w, row);
  }
  const recentAttitudes = attitudes.slice(-10).reverse().map((a) => ({
    day: a.day, kind: a.kind, label: attitudeByCode(a.code)?.label ?? a.code, note: a.note,
  }));

  let running = 0;
  const xpByDay = new Map<string, number>();
  for (const p of points) {
    running += p.amount;
    xpByDay.set(dayOf(p.createdAt), running);
  }
  const xp = [...xpByDay.entries()].map(([day, total]) => ({ day, total }));

  return {
    student: { id: student.id, name: student.user.name, level: student.level, currentXp: student.currentXp, classes: student.enrollments.filter((e) => e.status === 'ACTIVE').map((e) => e.class.name) },
    attendance: { lessons, rate: attendanceRate(lessons), averageGrade: average(grades) },
    topics: { items: topics, total: topicsTotal, done: topicsDone },
    attitudes: { weeks: [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)), recent: recentAttitudes, positive: attitudes.filter((a) => a.kind === 'POSITIVE').length, attention: attitudes.filter((a) => a.kind !== 'POSITIVE').length },
    xp,
    usage: { ...summarizeUsage(usageRows, brazilDay(), student.dailyLimitMinutes), canEdit: viewer.role === 'DIRETOR' },
    works: {
      games: games.map((g) => ({ title: g.title, status: g.status, className: g.classId ? projectClasses.get(g.classId) ?? null : null })),
      projects: projects.map((p) => ({ title: p.title, kind: p.kind, className: p.classId ? projectClasses.get(p.classId) ?? null : null })),
    },
  };
}

export type StudentProgress = Awaited<ReturnType<typeof getStudentProgress>>;

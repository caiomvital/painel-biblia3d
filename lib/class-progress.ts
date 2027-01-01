// Gráficos da turma: as mesmas medidas da ficha do aluno, agora por turma e cruzáveis (aluno x aluno, turma x turma, semana a semana).
// Todo aluno está na turma geral "Academia Bíblia 3D" e na turma do dia dele: a visão geral das turmas conta cada aluno
// só na turma do dia (nunca na geral), e a turma geral aparece como "todos os alunos".
// Só leitura, só equipe. "Ponto de atenção" é privado da equipe.
import { prisma } from '@/lib/prisma';
import { ACADEMY_CLASS_CODE } from '@/lib/academic-service';
import { attendanceRate, average, weekStart, ProgressAccessError } from '@/lib/student-progress';
import { averageUsedMinutes } from '@/lib/usage-report';

export const ALL_CLASSES = 'ALL';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = (d: Date) => d.toISOString().slice(0, 10);

export type Metrics = {
  attendance: number | null; // % de presença
  grade: number | null; // nota média 0-10
  topics: number | null; // % dos tópicos feitos
  positive: number; // atitudes positivas
  attention: number; // pontos de atenção
  xp: number; // pontos ganhos no período
  works: number; // jogos enviados
  usage: number | null; // minutos médios por dia de uso do painel
};

export function parsePeriod(from: unknown, to: unknown, now = new Date()) {
  const end = typeof to === 'string' && to ? to : dayOf(now);
  const start = typeof from === 'string' && from ? from : dayOf(new Date(now.getTime() - 90 * 86400_000));
  for (const d of [start, end]) if (!DAY.test(d) || dayOf(new Date(`${d}T12:00:00Z`)) !== d) throw new ProgressAccessError('Data inválida.', 400);
  if (start > end) throw new ProgressAccessError('O início não pode ser depois do fim.', 400);
  if ((new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86400_000 > 800) throw new ProgressAccessError('Período muito longo (máximo de cerca de 2 anos).', 400);
  return { from: start, to: end };
}

/** Média de uma lista de valores que podem faltar (ignora os vazios). */
export function meanOf(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

/** Qual turma está sendo vista: define quais trabalhos e jogos do aluno contam (o que é só da turma geral não conta na turma do dia). */
type WorksScope = { kind: 'class'; classId: string; academy: boolean } | { kind: 'overview'; academyId: string | null };

function projectScopeWhere(scope: WorksScope) {
  if (scope.kind === 'class') return scope.academy ? {} : { OR: [{ classId: null }, { classId: scope.classId }] };
  return scope.academyId ? { OR: [{ classId: null }, { classId: { not: scope.academyId } }] } : {};
}

async function loadStudents(studentIds: string[], period: { from: string; to: string }, scope: WorksScope) {
  const lo = new Date(`${period.from}T00:00:00Z`);
  const hi = new Date(`${period.to}T23:59:59Z`);
  const [attendances, enrollments, checks, attitudes, points, games, projects, usageRows] = await Promise.all([
    prisma.attendance.findMany({ where: { studentId: { in: studentIds }, lesson: { date: { gte: lo, lte: hi } } }, select: { studentId: true, status: true, grade: true, lesson: { select: { date: true } } } }),
    prisma.enrollment.findMany({ where: { studentId: { in: studentIds } }, select: { studentId: true, classId: true } }),
    prisma.lessonCheck.findMany({ where: { studentId: { in: studentIds }, report: { day: { gte: period.from, lte: period.to } } }, select: { studentId: true, reportId: true, checked: true } }),
    prisma.attitude.findMany({ where: { studentId: { in: studentIds }, day: { gte: period.from, lte: period.to } }, select: { studentId: true, kind: true, day: true } }),
    prisma.pointTransaction.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds }, createdAt: { gte: lo, lte: hi } }, _sum: { amount: true } }),
    prisma.game.groupBy({ by: ['authorStudentId'], where: { authorStudentId: { in: studentIds }, ...projectScopeWhere(scope) }, _count: { _all: true } }),
    prisma.project.groupBy({ by: ['authorStudentId'], where: { authorStudentId: { in: studentIds }, ...projectScopeWhere(scope) }, _count: { _all: true } }),
    prisma.studentDailyUsage.findMany({ where: { studentId: { in: studentIds }, day: { gte: period.from, lte: period.to } }, select: { studentId: true, seconds: true } }),
  ]);
  const classIds = [...new Set(enrollments.map((e) => e.classId))];
  const reports = await prisma.lessonReport.findMany({ where: { classId: { in: classIds }, day: { gte: period.from, lte: period.to } }, select: { id: true, classId: true, topics: true } });
  const topicsByClass = new Map<string, { id: string; n: number }[]>();
  for (const r of reports) if (r.topics.length) topicsByClass.set(r.classId, [...(topicsByClass.get(r.classId) ?? []), { id: r.id, n: r.topics.length }]);
  const doneBy = new Map<string, number>();
  for (const c of checks) doneBy.set(`${c.studentId}:${c.reportId}`, c.checked.length);

  const metrics = new Map<string, Metrics>();
  for (const id of studentIds) {
    const att = attendances.filter((a) => a.studentId === id);
    const myReports = [...new Set(enrollments.filter((e) => e.studentId === id).map((e) => e.classId))].flatMap((c) => topicsByClass.get(c) ?? []);
    const total = myReports.reduce((n, r) => n + r.n, 0);
    const done = myReports.reduce((n, r) => n + Math.min(doneBy.get(`${id}:${r.id}`) ?? 0, r.n), 0);
    const att2 = attitudes.filter((a) => a.studentId === id);
    metrics.set(id, {
      attendance: attendanceRate(att),
      grade: average(att.filter((a) => a.grade !== null).map((a) => a.grade as number)),
      topics: total ? Math.round((done / total) * 100) : null,
      positive: att2.filter((a) => a.kind === 'POSITIVE').length,
      attention: att2.filter((a) => a.kind !== 'POSITIVE').length,
      xp: points.find((p) => p.studentId === id)?._sum.amount ?? 0,
      works: (games.find((g) => g.authorStudentId === id)?._count._all ?? 0) + (projects.find((g) => g.authorStudentId === id)?._count._all ?? 0),
      usage: averageUsedMinutes(usageRows.filter((u) => u.studentId === id)),
    });
  }

  // Série semana a semana da turma (para ver a evolução no tempo).
  const weeks = new Map<string, { week: string; present: number; counted: number; grades: number[]; positive: number; attention: number }>();
  const row = (w: string) => weeks.get(w) ?? { week: w, present: 0, counted: 0, grades: [], positive: 0, attention: 0 };
  for (const a of attendances) {
    const w = weekStart(dayOf(a.lesson.date));
    const r = row(w);
    if (a.status === 'PRESENT' || a.status === 'ABSENT' || a.status === 'EXCUSED') { r.counted++; if (a.status === 'PRESENT') r.present++; }
    if (a.grade !== null) r.grades.push(a.grade);
    weeks.set(w, r);
  }
  for (const a of attitudes) {
    const w = weekStart(a.day);
    const r = row(w);
    if (a.kind === 'POSITIVE') r.positive++; else r.attention++;
    weeks.set(w, r);
  }
  const weekly = [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)).map((r) => ({
    week: r.week,
    attendance: r.counted ? Math.round((r.present / r.counted) * 100) : null,
    grade: average(r.grades),
    positive: r.positive,
    attention: r.attention,
  }));
  return { metrics, weekly };
}

function summary(rows: { metrics: Metrics }[]) {
  const m = rows.map((r) => r.metrics);
  return {
    attendance: meanOf(m.map((x) => x.attendance)),
    grade: meanOf(m.map((x) => x.grade)),
    topics: meanOf(m.map((x) => x.topics)),
    positive: m.reduce((n, x) => n + x.positive, 0),
    attention: m.reduce((n, x) => n + x.attention, 0),
    xp: m.reduce((n, x) => n + x.xp, 0),
    works: m.reduce((n, x) => n + x.works, 0),
    usage: meanOf(m.map((x) => x.usage)),
  };
}

/** Turmas que o usuário pode escolher: a direção vê todas; o professor, só as suas. */
export async function listClassOptions(viewer: { id: string; role: string }) {
  if (viewer.role === 'DIRETOR') {
    const classes = await prisma.class.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, code: true, isTest: true } });
    return { overview: true, classes: classes.map((c) => ({ id: c.id, name: c.name, kind: c.code === ACADEMY_CLASS_CODE ? 'academy' : c.isTest ? 'test' : 'class' })) };
  }
  if (viewer.role !== 'PROFESSOR') throw new ProgressAccessError('Acesso restrito à equipe.', 403);
  const teacher = await prisma.teacher.findUnique({ where: { userId: viewer.id }, select: { id: true } });
  const classes = teacher ? await prisma.class.findMany({ where: { teacherId: teacher.id }, orderBy: { name: 'asc' }, select: { id: true, name: true } }) : [];
  return { overview: false, classes: classes.map((c) => ({ ...c, kind: 'class' as const })) };
}

export async function getClassProgress(viewer: { id: string; role: string }, classIdIn: unknown, fromIn?: unknown, toIn?: unknown) {
  if (viewer.role !== 'DIRETOR' && viewer.role !== 'PROFESSOR') throw new ProgressAccessError('Acesso restrito à equipe.', 403);
  const period = parsePeriod(fromIn, toIn);
  const classId = typeof classIdIn === 'string' ? classIdIn : '';
  if (!classId) throw new ProgressAccessError('Escolha a turma.', 400);

  // Visão geral das turmas (só direção): cada aluno entra só na turma do dia dele.
  if (classId === ALL_CLASSES) {
    if (viewer.role !== 'DIRETOR') throw new ProgressAccessError('A visão geral é da direção.', 403);
    const classes = await prisma.class.findMany({
      where: { isTest: false, code: { not: ACADEMY_CLASS_CODE } }, orderBy: { name: 'asc' },
      select: { id: true, name: true, enrollments: { where: { status: 'ACTIVE', student: { user: { deactivatedAt: null, isTest: false } } }, select: { studentId: true } } },
    });
    const ids = [...new Set(classes.flatMap((c) => c.enrollments.map((e) => e.studentId)))];
    const academyId = (await prisma.class.findUnique({ where: { code: ACADEMY_CLASS_CODE }, select: { id: true } }))?.id ?? null;
    const { metrics, weekly } = ids.length ? await loadStudents(ids, period, { kind: 'overview', academyId }) : { metrics: new Map<string, Metrics>(), weekly: [] };
    const rows = classes.map((c) => {
      const kids = c.enrollments.map((e) => ({ metrics: metrics.get(e.studentId)! }));
      return { id: c.id, name: c.name, students: kids.length, ...summary(kids) };
    });
    return { mode: 'overview' as const, period, classes: rows, weekly, students: [] as never[], summary: summary(ids.map((id) => ({ metrics: metrics.get(id)! }))), totalStudents: ids.length };
  }

  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { id: true, name: true, code: true, teacherId: true } });
  if (!cls) throw new ProgressAccessError('Turma não encontrada.', 404);
  if (viewer.role === 'PROFESSOR') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: viewer.id }, select: { id: true } });
    if (!teacher || cls.teacherId !== teacher.id) throw new ProgressAccessError('Essa turma não é sua.', 403);
  }
  const enrollments = await prisma.enrollment.findMany({
    where: { classId: cls.id, status: 'ACTIVE', student: { user: { deactivatedAt: null } } },
    select: {
      student: { select: { id: true, user: { select: { name: true } }, enrollments: { where: { status: 'ACTIVE', class: { code: { not: ACADEMY_CLASS_CODE } } }, select: { class: { select: { name: true } } } } } },
    },
  });
  const ids = enrollments.map((e) => e.student.id);
  const { metrics, weekly } = ids.length ? await loadStudents(ids, period, { kind: 'class', classId: cls.id, academy: cls.code === ACADEMY_CLASS_CODE }) : { metrics: new Map<string, Metrics>(), weekly: [] };
  const students = enrollments
    .map((e) => ({ id: e.student.id, name: e.student.user.name, className: e.student.enrollments.map((x) => x.class.name).join(', ') || null, ...metrics.get(e.student.id)! }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return {
    mode: 'class' as const, period, className: cls.name, isAcademy: cls.code === ACADEMY_CLASS_CODE,
    classes: [] as never[], weekly, students, summary: summary(students.map((s) => ({ metrics: s }))), totalStudents: students.length,
  };
}

export type ClassProgress = Awaited<ReturnType<typeof getClassProgress>>;

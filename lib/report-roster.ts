import { prisma } from "./prisma";
import { ACADEMY_CLASS_CODE } from "./academic-service";
import { formatPhone, rosterChecks } from "./roster-check";

const activeStudent = { user: { deactivatedAt: null, isTest: false } } as const;

/** "Alunos por turma" (com o professor de cada uma) e "Conferência de cadastro" (alertas). Só alunos ativos; turmas de teste e a turma geral ficam de fora. */
export async function rosterReport(type: "roster" | "roster-check", classId?: string) {
  const realClass = { isTest: false, code: { not: ACADEMY_CLASS_CODE } } as const;
  if (type === "roster") {
    const classes = await prisma.class.findMany({
      where: { ...realClass, ...(classId ? { id: classId } : {}) },
      orderBy: { name: "asc" },
      select: { name: true, teacher: { select: { user: { select: { name: true, deactivatedAt: true } } } }, enrollments: { where: { status: "ACTIVE", student: activeStudent }, select: { student: { select: { guardianPhone: true, user: { select: { name: true } } } } } } },
    });
    const rows: (string | number | null)[][] = [];
    let total = 0;
    for (const c of classes) {
      const teacher = c.teacher ? `${c.teacher.user.name}${c.teacher.user.deactivatedAt ? " (desativado)" : ""}` : "(sem professor)";
      const kids = c.enrollments.map((e) => e.student).sort((a, b) => a.user.name.localeCompare(b.user.name, "pt-BR"));
      total += kids.length;
      if (kids.length === 0) rows.push([c.name, teacher, "(sem alunos)", ""]);
      for (const k of kids) rows.push([c.name, teacher, k.user.name, formatPhone(k.guardianPhone)]);
    }
    return { columns: ["Turma", "Professor", "Aluno", "Telefone do responsável"], rows, note: `${total} aluno(s) ativo(s) em ${classes.length} turma(s). Contas de teste, alunos desativados e a turma geral não entram.` };
  }
  const [students, classes] = await Promise.all([
    prisma.student.findMany({
      where: activeStudent,
      select: { guardianPhone: true, user: { select: { name: true } }, enrollments: { where: { status: "ACTIVE" }, select: { class: { select: { name: true, code: true, isTest: true } } } } },
    }),
    prisma.class.findMany({ where: realClass, orderBy: { name: "asc" }, select: { name: true, teacher: { select: { user: { select: { name: true, deactivatedAt: true } } } } } }),
  ]);
  const alerts = rosterChecks(
    students.map((s) => ({
      name: s.user.name, phone: s.guardianPhone,
      classes: s.enrollments.filter((e) => !e.class.isTest && e.class.code !== ACADEMY_CLASS_CODE).map((e) => e.class.name),
      inAcademy: s.enrollments.some((e) => e.class.code === ACADEMY_CLASS_CODE),
    })),
    classes.map((c) => ({ name: c.name, teacherName: c.teacher?.user.name ?? null, teacherActive: !c.teacher?.user.deactivatedAt })),
  );
  const rows: (string | number | null)[][] = alerts.length ? alerts : [["Nenhum problema encontrado", "", ""]];
  return { columns: ["Alerta", "Aluno ou turma", "Detalhe"], rows, note: `${students.length} aluno(s) ativo(s) conferido(s). Procura aluno em duas turmas, sem turma, nome repetido, nome de teste e turma com professor desativado ou sem professor.` };
}

#!/usr/bin/env node
/**
 * Gera perfis de teste: 2 turmas, 2 professores e 4 alunos (idempotente).
 *
 *   node scripts/seed-teste.cjs              cria/atualiza (só em banco LOCAL: 127.0.0.1/localhost)
 *   node scripts/seed-teste.cjs --limpar     apaga tudo que o script criou
 *   node scripts/seed-teste.cjs --producao   permite rodar em banco remoto (exige CONFIRMO=sim)
 *
 * O banco vem de DATABASE_URL. Tudo que o script cria é identificável: logins "teste.*", turmas B3D-TST1/B3D-TST2,
 * matrículas "TESTE90xx". Senha de todos: demo123 (sem troca obrigatória).
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const PASSWORD = 'demo123';
const ACADEMY = 'B3D-ACAD';
const PROFS = [
  { login: 'teste.profa', name: 'Prof. Teste A', code: 'B3D-TST1', cname: 'Teste BL 2026 08h30 Sab', time: '08:30 - 10:30' },
  { login: 'teste.profb', name: 'Prof. Teste B', code: 'B3D-TST2', cname: 'Teste BL 2026 10h30 Sab', time: '10:30 - 12:30' },
];
const KIDS = [
  { login: 'teste.aluno1', name: 'Ana Teste', turma: 0, xp: 120, phone: '81990009001' },
  { login: 'teste.aluno2', name: 'Bruno Teste', turma: 0, xp: 60, phone: '81990009002' },
  { login: 'teste.aluno3', name: 'Clara Teste', turma: 1, xp: 90, phone: '81990009003' },
  { login: 'teste.aluno4', name: 'Davi Teste', turma: 1, xp: 30, phone: '81990009004' },
];
const AULAS = [
  { title: 'B3D 051 · Planilhas pt 3 / Formatação condicional', topics: ['Planilhas', 'Formatação condicional'] },
  { title: 'Aula 054A · Grok pt 3 / Storybook', topics: ['O que é o Grok: IA multitarefa criada pela xAI, de Elon Musk, lançada no fim de 2023', 'Elon Musk e suas empresas: Tesla, SpaceX e Starlink', 'Tela inicial do Grok', 'Criar imagens a partir de uma foto e de um prompt (storybook)'] },
  { title: 'Aula 062B · Planilhas pt 2', topics: ['Google Planilhas: ferramenta de planilhas online do Google, parecida com o Excel, com colaboração em tempo real', 'O que é uma planilha, uma célula, uma linha e uma coluna', 'Como acessar o Google Planilhas'] },
];

async function main() {
  const url = process.env.DATABASE_URL || '';
  const local = /@(127\.0\.0\.1|localhost|\[::1\])[:/]/.test(url);
  if (!url) throw new Error('DATABASE_URL não definida.');
  if (!local) {
    if (!process.argv.includes('--producao') || process.env.CONFIRMO !== 'sim') {
      throw new Error('Banco remoto: use --producao e CONFIRMO=sim se for isso mesmo.');
    }
  }
  const p = new PrismaClient();
  try {
    if (process.argv.includes('--limpar')) {
      const del = await p.user.deleteMany({ where: { email: { startsWith: 'teste.', in: [...PROFS, ...KIDS].map((x) => x.login) } } });
      const cl = await p.class.deleteMany({ where: { code: { in: PROFS.map((x) => x.code) } } });
      console.log(`removidos: ${del.count} usuários, ${cl.count} turmas`);
      return;
    }
    const hash = await bcrypt.hash(PASSWORD, 10);
    const mkUser = (email, name, role) =>
      p.user.upsert({ where: { email }, update: {}, create: { email, name, role, passwordHash: hash, mustChangePassword: false } });

    let course = await p.course.findFirst({ where: { code: 'B3D' } });
    if (!course) course = await p.course.create({ data: { code: 'B3D', name: 'Bíblia 3D', workloadHours: 120 } });

    const baseClass = { courseId: course.id, startDate: new Date(), daysOfWeek: 'SAB', durationMinutes: 120, lessonsPerWeek: 1, status: 'ACTIVE' };
    const academy = (await p.class.findUnique({ where: { code: ACADEMY } })) ||
      (await p.class.create({ data: { ...baseClass, code: ACADEMY, name: 'Academia Bíblia 3D', scheduleTime: '08:30 - 17:30' } }));

    const turmas = [];
    for (const pr of PROFS) {
      const u = await mkUser(pr.login, pr.name, 'PROFESSOR');
      const t = await p.teacher.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id, specialty: 'Bíblia 3D' } });
      const c = await p.class.upsert({
        where: { code: pr.code }, update: { teacherId: t.id },
        create: { ...baseClass, code: pr.code, name: pr.cname, scheduleTime: pr.time, teacherId: t.id },
      });
      if ((await p.classSyllabusItem.count({ where: { classId: c.id } })) === 0) {
        await p.classSyllabusItem.createMany({ data: AULAS.map((a, i) => ({ classId: c.id, orderIndex: i + 1, title: a.title, topics: a.topics })) });
      }
      turmas.push(c);
    }
    let n = 0;
    for (const k of KIDS) {
      n++;
      const u = await mkUser(k.login, k.name, 'ALUNO');
      const s = await p.student.upsert({
        where: { userId: u.id }, update: {},
        create: {
          userId: u.id, registrationNumber: `TESTE${9000 + n}`, currentXp: k.xp, level: 1, coinBalance: 0,
          guardianName: `Responsável de ${k.name}`, guardianPhone: k.phone, profileCompleted: true, accessPending: false,
        },
      });
      // a turma de horário vem primeiro (matrícula mais antiga), depois a Academia
      for (const classId of [turmas[k.turma].id, academy.id]) {
        await p.enrollment.upsert({ where: { studentId_classId: { studentId: s.id, classId } }, update: { status: 'ACTIVE' }, create: { studentId: s.id, classId } });
      }
    }
    console.log(`ok: ${PROFS.length} professores, ${turmas.length} turmas, ${KIDS.length} alunos (senha ${PASSWORD})`);
    for (const x of [...PROFS, ...KIDS]) console.log(`  ${x.login}`);
  } finally {
    await p.$disconnect();
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });

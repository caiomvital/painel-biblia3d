#!/usr/bin/env node
/**
 * Cria (ou atualiza) a conta de demonstração dividida entre os convidados: login "convidado.teste", senha "teste".
 * Só leitura e 24 h a partir do 1º acesso de cada navegador (a regra está no servidor). Fica numa turma à parte
 * (B3D-CONVIDADOS), com 3 aulas, para não aparecer nas turmas reais. Idempotente.
 *   node scripts/seed-convidado.cjs
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function main() {
  const p = new PrismaClient();
  try {
    const hash = await bcrypt.hash('teste', 10);
    const user = await p.user.upsert({
      where: { email: 'convidado.teste' }, update: { passwordHash: hash, mustChangePassword: false },
      create: { email: 'convidado.teste', name: 'Convidado', role: 'ALUNO', passwordHash: hash, mustChangePassword: false },
    });
    let course = await p.course.findFirst({ where: { code: 'B3D' } });
    if (!course) course = await p.course.create({ data: { code: 'B3D', name: 'Bíblia 3D', workloadHours: 120 } });
    const turma = (await p.class.findUnique({ where: { code: 'B3D-CONVIDADOS' } })) || (await p.class.create({
      data: { code: 'B3D-CONVIDADOS', name: 'Convidados (demonstração)', courseId: course.id, startDate: new Date(), daysOfWeek: 'SAB', durationMinutes: 120, lessonsPerWeek: 1, status: 'ACTIVE', scheduleTime: '08:30 - 10:30' },
    }));
    if ((await p.classSyllabusItem.count({ where: { classId: turma.id } })) === 0) {
      const ref = await p.class.findUnique({ where: { code: 'B3D-M1' } });
      const itens = ref ? await p.classSyllabusItem.findMany({ where: { classId: ref.id }, orderBy: { orderIndex: 'asc' }, take: 3 }) : [];
      const base = itens.length ? itens.map((i) => ({ title: i.title, topics: i.topics })) : [{ title: 'Programação com Blocos (1)', topics: ['Programar é dar ordens ao computador', 'Encaixar os blocos na ordem certa'] }];
      await p.classSyllabusItem.createMany({ data: base.map((b, i) => ({ classId: turma.id, orderIndex: i + 1, title: b.title, topics: b.topics })) });
    }
    const st = await p.student.upsert({
      where: { userId: user.id }, update: { accessPending: false, profileCompleted: true, avatar: 'menina' },
      create: { userId: user.id, registrationNumber: 'DEMO0001', currentXp: 120, level: 2, coinBalance: 30, guardianName: 'Convidado', guardianPhone: '81000000000', profileCompleted: true, accessPending: false, avatar: 'menina' },
    });
    await p.enrollment.upsert({ where: { studentId_classId: { studentId: st.id, classId: turma.id } }, update: { status: 'ACTIVE' }, create: { studentId: st.id, classId: turma.id } });
    console.log('ok: convidado.teste / teste (turma B3D-CONVIDADOS, 3 aulas)');
  } finally { await p.$disconnect(); }
}
main().catch((e) => { console.error(e.message); process.exit(1); });

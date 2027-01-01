import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { publicError } from '@/lib/operational-log';
import { MAX_LIMIT_MINUTES, MIN_LIMIT_MINUTES } from '@/lib/usage-limit';

/** A direção ajusta o limite diário de uso do painel de um aluno. minutes = null volta ao padrão (2 h). */
export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (session.role !== 'DIRETOR') return NextResponse.json({ error: 'Só a direção pode alterar o limite.' }, { status: 403 });
    const body = await req.json().catch(() => ({}));
    const studentId = typeof body?.studentId === 'string' ? body.studentId : '';
    const raw = body?.minutes;
    const minutes = raw === null ? null : typeof raw === 'number' && Number.isInteger(raw) ? raw : undefined;
    if (!studentId || minutes === undefined) return NextResponse.json({ error: 'Informe o aluno e o limite em minutos.' }, { status: 400 });
    if (minutes !== null && (minutes < MIN_LIMIT_MINUTES || minutes > MAX_LIMIT_MINUTES))
      return NextResponse.json({ error: `O limite deve ficar entre ${MIN_LIMIT_MINUTES} e ${MAX_LIMIT_MINUTES} minutos.` }, { status: 400 });
    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true, dailyLimitMinutes: true, user: { select: { name: true } } } });
    if (!student) return NextResponse.json({ error: 'Aluno não encontrado.' }, { status: 404 });
    await prisma.$transaction([
      prisma.student.update({ where: { id: studentId }, data: { dailyLimitMinutes: minutes } }),
      prisma.auditLog.create({ data: {
        actorId: session.id, actorName: session.name, action: 'Limite diário de uso alterado', entityId: studentId,
        summary: `${student.user.name}: ${student.dailyLimitMinutes ?? 'padrão'} → ${minutes ?? 'padrão'} min por dia`, reason: null,
      } }),
    ]);
    return NextResponse.json({ ok: true, minutes });
  } catch (e) {
    return NextResponse.json({ error: publicError(e, 'Não foi possível salvar o limite.', 'director.students.usage-limit.failed') }, { status: 500 });
  }
}

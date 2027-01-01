import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { isDemoEmail } from '@/lib/demo';
import { recordUsage, usageStatus, limitSecondsFor } from '@/lib/usage-limit';

/** O navegador do aluno chama a cada minuto enquanto o painel está aberto e visível. */
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ exempt: true });
  if (isDemoEmail(session.email)) return NextResponse.json({ exempt: true });
  const now = new Date();
  const used = await recordUsage(session.studentId, now);
  return NextResponse.json(usageStatus(used, now, await limitSecondsFor(session.studentId)));
}

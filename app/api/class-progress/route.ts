import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getClassProgress, listClassOptions } from '@/lib/class-progress';
import { ProgressAccessError } from '@/lib/student-progress';

/** Gráficos da turma: direção (todas as turmas e visão geral) e professor (só as turmas dele). */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  const viewer = { id: session.id, role: session.role };
  const q = req.nextUrl.searchParams;
  try {
    const data = q.get('list') ? await listClassOptions(viewer) : await getClassProgress(viewer, q.get('classId'), q.get('from'), q.get('to'));
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof ProgressAccessError) return NextResponse.json({ error: error.message }, { status: error.statusCode });
    console.error('class-progress.failed', error);
    return NextResponse.json({ error: 'Erro ao carregar os gráficos da turma.' }, { status: 500 });
  }
}

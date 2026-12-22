import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getStudentProgress, ProgressAccessError } from '@/lib/student-progress';

/** Ficha de progresso do aluno: só professor (de turma do aluno) e direção. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  try {
    const data = await getStudentProgress({ id: session.id, role: session.role }, req.nextUrl.searchParams.get('studentId'));
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof ProgressAccessError) return NextResponse.json({ error: error.message }, { status: error.statusCode });
    console.error('student-progress.failed', error);
    return NextResponse.json({ error: 'Erro ao carregar a ficha do aluno.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { parentsArea } from '@/lib/parent-notices';

/** Área dos pais do aluno: avaliação dele (fixada) e avisos recentes da turma e da escola. Só dados do próprio aluno. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  try {
    return NextResponse.json(await parentsArea(session.studentId));
  } catch (error) {
    console.error('kids.parents.failed', error);
    return NextResponse.json({ error: 'Não foi possível carregar os avisos.' }, { status: 500 });
  }
}

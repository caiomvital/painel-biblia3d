import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { awardParentsView } from '@/lib/kids-service';

/** Pontos quando os pais abrem o Conteúdo Programático. O servidor decide: 1ª vez sempre, depois a cada 30 minutos. */
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  try {
    return NextResponse.json(await awardParentsView(session.studentId));
  } catch (error) {
    console.error('kids.parents-view.failed', error);
    return NextResponse.json({ awarded: false }, { status: 200 });
  }
}

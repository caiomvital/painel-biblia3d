import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { saveAvatar } from '@/lib/kids-service';

/** O aluno escolhe a carinha do topo; fica guardada no banco e vale em qualquer aparelho. */
export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  const body = await req.json().catch(() => null);
  try {
    return NextResponse.json(await saveAvatar(session.studentId, body?.avatar));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Não foi possível guardar.' }, { status: 400 });
  }
}

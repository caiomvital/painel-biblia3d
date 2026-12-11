import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { STUDENT_MESSAGES_ENABLED } from '@/lib/student-messages-flag';
import { publicError } from '@/lib/operational-log';
import { UserError } from '@/lib/user-error';
import { acknowledge, studentInbox } from '@/lib/student-messages';

async function student() {
  if (!STUDENT_MESSAGES_ENABLED) return { error: NextResponse.json({ error: 'Não encontrado.' }, { status: 404 }) };
  const s = await getSession();
  if (!s) return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  if (s.role !== 'ALUNO' || !s.studentId) return { error: NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 }) };
  return { studentId: s.studentId };
}

/** Recados do próprio aluno. */
export async function GET() {
  const a = await student();
  if ('error' in a) return a.error;
  try {
    return NextResponse.json({ messages: await studentInbox(a.studentId) });
  } catch (error) {
    return NextResponse.json({ error: publicError(error, 'Não foi possível carregar os recados.', 'kids.messages.get.failed') }, { status: 500 });
  }
}

/** { id, editedAt }: o aluno tocou em OK. */
export async function POST(req: NextRequest) {
  const a = await student();
  if ('error' in a) return a.error;
  try {
    const b = await req.json().catch(() => ({}));
    return NextResponse.json(await acknowledge(a.studentId, b.id, b.editedAt));
  } catch (error) {
    if (error instanceof UserError) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ error: publicError(error, 'Não foi possível confirmar.', 'kids.messages.post.failed') }, { status: 500 });
  }
}

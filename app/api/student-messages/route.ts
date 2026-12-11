import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { STUDENT_MESSAGES_ENABLED } from '@/lib/student-messages-flag';
import { publicError } from '@/lib/operational-log';
import { UserError } from '@/lib/user-error';
import { editMessage, listSent, MESSAGE_MAX_CHARS, recipients, removeMessage, sendMessage } from '@/lib/student-messages';

async function actor() {
  if (!STUDENT_MESSAGES_ENABLED) return { error: NextResponse.json({ error: 'Não encontrado.' }, { status: 404 }) };
  const s = await getSession();
  if (!s) return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  if (s.role !== 'PROFESSOR' && s.role !== 'DIRETOR') return { error: NextResponse.json({ error: 'Acesso restrito a professores e diretores.' }, { status: 403 }) };
  return { actor: { id: s.id, role: s.role, name: s.name } };
}

function fail(error: unknown, fallback: string) {
  if (error instanceof UserError) return NextResponse.json({ error: error.message }, { status: (error as { statusCode?: number }).statusCode ?? 400 });
  return NextResponse.json({ error: publicError(error, fallback, 'student-messages.failed') }, { status: 500 });
}

/** Recados enviados e os alunos para quem dá para escrever. */
export async function GET() {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    const [messages, students] = await Promise.all([listSent(a.actor), recipients(a.actor)]);
    return NextResponse.json({ messages, students, maxChars: MESSAGE_MAX_CHARS });
  } catch (error) {
    return fail(error, 'Não foi possível carregar os recados.');
  }
}

export async function POST(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    const b = await req.json().catch(() => ({}));
    return NextResponse.json(await sendMessage(a.actor, b.studentId, b.text));
  } catch (error) {
    return fail(error, 'Não foi possível enviar o recado.');
  }
}

export async function PATCH(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    const b = await req.json().catch(() => ({}));
    return NextResponse.json(await editMessage(a.actor, b.id, b.text));
  } catch (error) {
    return fail(error, 'Não foi possível salvar o recado.');
  }
}

export async function DELETE(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    return NextResponse.json(await removeMessage(a.actor, req.nextUrl.searchParams.get('id')));
  } catch (error) {
    return fail(error, 'Não foi possível remover o recado.');
  }
}

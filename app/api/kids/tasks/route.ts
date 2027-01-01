import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { publicError } from '@/lib/operational-log';
import { listStudentTasks, pingTask, submitTask, takeTask } from '@/lib/task-service';
import { TaskError } from '@/lib/task-rules';

async function student() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  if (session.role !== 'ALUNO' || !session.studentId) return { error: NextResponse.json({ error: 'Acesso restrito ao aluno.' }, { status: 403 }) };
  return { studentId: session.studentId };
}

function fail(error: unknown) {
  if (error instanceof TaskError) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: publicError(error, 'Algo deu errado com a tarefa. Tente de novo.', 'kids.tasks.failed') }, { status: 500 });
}

export async function GET() {
  const s = await student();
  if ('error' in s) return s.error;
  try { return NextResponse.json({ tasks: await listStudentTasks(s.studentId) }); } catch (e) { return fail(e); }
}

/** action: take (pegar), ping (aviso de que está estudando), submit (entregar). */
export async function POST(req: NextRequest) {
  const s = await student();
  if ('error' in s) return s.error;
  try {
    const body = await req.json();
    if (body?.action === 'take') return NextResponse.json(await takeTask(s.studentId, body.taskId));
    if (body?.action === 'ping') return NextResponse.json(await pingTask(s.studentId, body.taskId));
    if (body?.action === 'submit') return NextResponse.json(await submitTask(s.studentId, body.taskId));
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  } catch (e) { return fail(e); }
}

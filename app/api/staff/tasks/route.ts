import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { publicError } from '@/lib/operational-log';
import { createTask, listStaffClasses, listStaffTasks, setTaskActive } from '@/lib/task-service';
import { TaskError } from '@/lib/task-rules';

/** Tarefas de estudo: professor (só das próprias turmas) e direção (todas). */
async function staff() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  if (session.role !== 'PROFESSOR' && session.role !== 'DIRETOR') return { error: NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 }) };
  return { viewer: { id: session.id, role: session.role, name: session.name } };
}

function fail(error: unknown, fallback: string) {
  if (error instanceof TaskError) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: publicError(error, fallback, 'staff.tasks.failed') }, { status: 500 });
}

export async function GET() {
  const s = await staff();
  if ('error' in s) return s.error;
  try { const [tasks, classes] = await Promise.all([listStaffTasks(s.viewer), listStaffClasses(s.viewer)]);
    return NextResponse.json({ tasks, classes }); } catch (e) { return fail(e, 'Erro ao carregar as tarefas.'); }
}

export async function POST(req: NextRequest) {
  const s = await staff();
  if ('error' in s) return s.error;
  try { return NextResponse.json(await createTask(s.viewer, await req.json())); } catch (e) { return fail(e, 'Não foi possível criar a tarefa.'); }
}

export async function PATCH(req: NextRequest) {
  const s = await staff();
  if ('error' in s) return s.error;
  try {
    const body = await req.json();
    return NextResponse.json(await setTaskActive(s.viewer, body?.taskId, body?.active));
  } catch (e) { return fail(e, 'Não foi possível mudar a tarefa.'); }
}

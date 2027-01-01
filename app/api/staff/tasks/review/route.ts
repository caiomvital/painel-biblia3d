import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { publicError } from '@/lib/operational-log';
import { reviewSubmission } from '@/lib/task-service';
import { TaskError } from '@/lib/task-rules';

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'PROFESSOR' && session.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 });
  try {
    const body = await req.json();
    return NextResponse.json(await reviewSubmission({ id: session.id, role: session.role, name: session.name }, body?.submissionId, body?.action, body?.note));
  } catch (error) {
    if (error instanceof TaskError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: publicError(error, 'Não foi possível revisar a entrega.', 'staff.tasks.review.failed') }, { status: 500 });
  }
}

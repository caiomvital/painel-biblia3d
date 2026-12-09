import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { publicError } from '@/lib/operational-log';
import { createNotice, deleteNotice, getEvaluation, listNotices, noticeSetup, saveEvaluation } from '@/lib/parent-notices';

async function actor() {
  const session = await getSession();
  if (!session) return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  if (session.role !== 'PROFESSOR' && session.role !== 'DIRETOR') {
    return { error: NextResponse.json({ error: 'Acesso restrito a professores e diretores.' }, { status: 403 }) };
  }
  return { actor: { id: session.id, role: session.role } };
}

function fail(error: any, fallback: string) {
  return NextResponse.json({ error: error?.message || fallback }, { status: error?.statusCode === 403 ? 403 : 400 });
}

/** view=setup (turmas e limites + avisos), view=evaluation&studentId=… (avaliação atual do aluno). */
export async function GET(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  const q = req.nextUrl.searchParams;
  try {
    if (q.get('view') === 'evaluation') return NextResponse.json(await getEvaluation(a.actor, q.get('studentId')));
    return NextResponse.json({ ...(await noticeSetup(a.actor)), notices: await listNotices(a.actor) });
  } catch (error: any) {
    if (error?.statusCode) return fail(error, 'Não foi possível carregar.');
    return NextResponse.json({ error: publicError(error, 'Erro ao carregar.', 'parent-notices.get.failed') }, { status: 500 });
  }
}

/** { action: 'evaluation', studentId, items } ou { action: 'notice', classId, title, items } */
export async function POST(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    const b = await req.json();
    if (b?.action === 'evaluation') return NextResponse.json(await saveEvaluation(a.actor, b.studentId, b.items));
    if (b?.action === 'notice') return NextResponse.json(await createNotice(a.actor, b));
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  } catch (error: any) {
    if (error?.statusCode || error instanceof Error) return fail(error, 'Não foi possível salvar.');
    return NextResponse.json({ error: publicError(error, 'Erro ao salvar.', 'parent-notices.post.failed') }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const a = await actor();
  if ('error' in a) return a.error;
  try {
    return NextResponse.json(await deleteNotice(a.actor, req.nextUrl.searchParams.get('id')));
  } catch (error: any) {
    return fail(error, 'Não foi possível apagar.');
  }
}

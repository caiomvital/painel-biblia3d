import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { listPending, PendingError, resolvePending, type PendingAction } from '@/lib/import-pending';

async function director() {
  const s = await getSession();
  return s && s.role === 'DIRETOR' ? s : null;
}

/** Alunos da planilha que não foram cadastrados ("Não cadastrados"). Só a direção. */
export async function GET() {
  if (!(await director())) return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  return NextResponse.json(await listPending());
}

/** { id, action: 'register' | 'move' | 'discard', classId?, name?, phone? } */
export async function POST(req: NextRequest) {
  const s = await director();
  if (!s) return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  try {
    const b = await req.json();
    if (typeof b?.id !== 'string' || !['register', 'move', 'discard'].includes(b?.action)) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
    const input: PendingAction = b.action === 'discard' ? { id: b.id, action: 'discard' }
      : b.action === 'move' ? { id: b.id, action: 'move', classId: typeof b.classId === 'string' ? b.classId : undefined }
      : { id: b.id, action: 'register', classId: typeof b.classId === 'string' ? b.classId : undefined, name: typeof b.name === 'string' ? b.name : undefined, phone: typeof b.phone === 'string' ? b.phone : undefined };
    return NextResponse.json(await resolvePending(s, input));
  } catch (e) {
    if (e instanceof PendingError) return NextResponse.json({ error: e.message }, { status: 400 });
    const name = e instanceof Error ? e.name : '';
    return NextResponse.json({ error: name === 'UserError' && e instanceof Error ? e.message : 'Não foi possível concluir.' }, { status: 400 });
  }
}

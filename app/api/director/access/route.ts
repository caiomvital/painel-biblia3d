import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { trackedChange } from '@/lib/panel-events';
import { AccountStatusError, setAccountActive } from '@/lib/account-status';

/** Direção desativa ou reativa um aluno ou professor. Não apaga nada. Body: { kind: 'student'|'teacher', id, active, classId? (ao reativar aluno), reason? } */
export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (s.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  try {
    const b = await req.json();
    if ((b.kind !== 'student' && b.kind !== 'teacher') || typeof b.id !== 'string' || !b.id || typeof b.active !== 'boolean')
      return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
    const label = `${b.kind === 'student' ? 'Aluno' : 'Professor'} ${b.active ? 'reativado' : 'desativado'}`;
    await trackedChange(s, label, b.id, b.reason, () => setAccountActive(b.kind, b.id, b.active, typeof b.classId === 'string' ? b.classId : undefined));
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error instanceof AccountStatusError ? error.message : 'Não foi possível concluir.' }, { status: 400 });
  }
}

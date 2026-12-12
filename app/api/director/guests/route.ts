import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { trackedChange } from '@/lib/panel-events';
import { publicError } from '@/lib/operational-log';
import { createGuest, listGuests, restartGuest, resetGuestPassword } from '@/lib/guest-accounts';

export const dynamic = 'force-dynamic';

async function director() {
  const s = await getSession();
  return s && s.role === 'DIRETOR' ? s : null;
}
const denied = () => NextResponse.json({ error: 'Acesso restrito à direção.' }, { status: 403 });

/** Contas de teste de 24 h (login "convidado.…"). Só a direção. */
export async function GET() {
  if (!(await director())) return denied();
  try {
    return NextResponse.json({ accounts: await listGuests() });
  } catch (error) {
    return NextResponse.json({ error: publicError(error, 'Erro ao listar as contas de teste.', 'director.guests.failed') }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await director();
  if (!session) return denied();
  try {
    const b = await req.json();
    const created = await trackedChange(session, 'Conta de teste (24 h) criada', '', b.reason, () => createGuest(String(b.name ?? '')));
    return NextResponse.json({ ok: true, account: created });
  } catch (error) {
    return NextResponse.json({ error: publicError(error, 'Não foi possível criar a conta de teste.', 'director.guests.failed') }, { status: 400 });
  }
}

/** { id, action: "restart" } recomeça as 24 h · { id, action: "password" } gera uma senha nova (aparece uma vez). */
export async function PATCH(req: NextRequest) {
  const session = await director();
  if (!session) return denied();
  try {
    const b = await req.json();
    const id = String(b.id ?? '');
    if (b.action === 'restart') {
      await trackedChange(session, 'Conta de teste (24 h) reiniciada', id, b.reason, () => restartGuest(id));
      return NextResponse.json({ ok: true });
    }
    if (b.action === 'password') {
      const done = await trackedChange(session, 'Senha de conta de teste redefinida', id, b.reason, () => resetGuestPassword(id));
      return NextResponse.json({ ok: true, account: done });
    }
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: publicError(error, 'Não foi possível salvar.', 'director.guests.failed') }, { status: 400 });
  }
}

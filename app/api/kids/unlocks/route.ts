import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { purchaseUnlock } from '@/lib/unlock-service';

/** Compra de avatar ou tema com moedas. O servidor confere o preço e o saldo livre; o aluno só diz o que quer. */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'ALUNO' || !session.studentId) return NextResponse.json({ error: 'Acesso restrito a alunos.' }, { status: 403 });
  const body = await req.json().catch(() => null);
  try {
    return NextResponse.json(await purchaseUnlock(session.studentId, body?.key));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Não foi possível comprar.' }, { status: 400 });
  }
}

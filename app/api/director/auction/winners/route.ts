import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { publicError } from '@/lib/operational-log';
import { listAuctionWinners } from '@/lib/auction-winners';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (session.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  try {
    return NextResponse.json({ winners: await listAuctionWinners() });
  } catch (error) {
    return NextResponse.json({ error: publicError(error, 'Erro ao consultar ganhadores.', 'director.auction.winners.failed') }, { status: 500 });
  }
}

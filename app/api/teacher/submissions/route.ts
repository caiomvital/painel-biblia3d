import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { listSubmissions } from '@/lib/submissions';

/** Lista de trabalhos enviados (sites, apps e jogos). Professor: os das suas turmas e os que enviou. Direção: todos. */
export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s || (s.role !== 'PROFESSOR' && s.role !== 'DIRETOR')) return NextResponse.json({ error: 'Acesso restrito ao corpo docente.' }, { status: 403 });
  const items = await listSubmissions({ id: s.id, role: s.role }, req.nextUrl.searchParams.get('q') ?? undefined);
  return NextResponse.json({ items });
}

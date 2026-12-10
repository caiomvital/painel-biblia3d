import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { buildTemplate } from '@/lib/spreadsheet';

/** Modelo da planilha de alunos (.xlsx) com as turmas e os professores de hoje. Só a direção. */
export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (s.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  const classes = await prisma.class.findMany({
    where: { status: { not: 'FINISHED' } }, orderBy: { name: 'asc' },
    select: { name: true, teacher: { select: { user: { select: { name: true } } } } },
  });
  const file = await buildTemplate(classes.map((c) => ({ name: c.name, teacher: c.teacher?.user.name ?? '' })));
  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="modelo-alunos.xlsx"',
      'Cache-Control': 'no-store',
    },
  });
}

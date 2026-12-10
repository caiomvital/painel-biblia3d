import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { analyzeImport, MAX_IMPORT_CHARS, runImport } from '@/lib/student-import';

/**
 * Importação de alunos por planilha (CSV). Só a direção.
 * { csv, commit: false } -> prévia linha a linha, sem gravar nada.
 * { csv, commit: true }  -> cadastra as linhas válidas (o servidor confere tudo de novo) e registra na auditoria.
 */
export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  if (s.role !== 'DIRETOR') return NextResponse.json({ error: 'Acesso restrito à diretoria.' }, { status: 403 });
  try {
    const b = await req.json();
    if (typeof b?.csv !== 'string' || !b.csv.trim()) return NextResponse.json({ error: 'Escolha o arquivo da planilha.' }, { status: 400 });
    if (b.csv.length > MAX_IMPORT_CHARS) return NextResponse.json({ error: 'Arquivo grande demais. Envie até 300 alunos por vez.' }, { status: 413 });
    if (b.commit !== true) {
      const a = await analyzeImport(b.csv);
      return a.error ? NextResponse.json({ error: a.error }, { status: 400 }) : NextResponse.json({ rows: a.rows });
    }
    const r = await runImport(b.csv);
    if ('error' in r && r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    const failed = r.rows.filter((x) => x.status === 'error').length;
    const existing = r.rows.filter((x) => x.status === 'exists').length;
    await prisma.auditLog.create({ data: {
      actorId: s.id, actorName: s.name, action: 'Alunos importados por planilha', entityId: 'import',
      summary: `Importação: ${r.created} cadastrados, ${existing} já existiam, ${failed} recusados`, reason: null,
    } });
    return NextResponse.json({ created: r.created, rows: r.rows });
  } catch {
    return NextResponse.json({ error: 'Não foi possível importar a planilha.' }, { status: 400 });
  }
}

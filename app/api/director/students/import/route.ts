import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { analyzeImport, MAX_IMPORT_CHARS, runImport, type ImportOverrides } from '@/lib/student-import';
import { xlsxToTable } from '@/lib/spreadsheet';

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
    // CSV como texto, ou planilha Excel (.xlsx) em base64
    let source: string | string[][];
    if (typeof b?.xlsx === 'string' && b.xlsx) {
      if (b.xlsx.length > 900_000) return NextResponse.json({ error: 'Arquivo grande demais. Envie até 300 alunos por vez.' }, { status: 413 });
      source = await xlsxToTable(Buffer.from(b.xlsx, 'base64'));
    } else {
      if (typeof b?.csv !== 'string' || !b.csv.trim()) return NextResponse.json({ error: 'Escolha o arquivo da planilha.' }, { status: 400 });
      if (b.csv.length > MAX_IMPORT_CHARS) return NextResponse.json({ error: 'Arquivo grande demais. Envie até 300 alunos por vez.' }, { status: 413 });
      source = b.csv;
    }
    // "Você quis dizer…": a direção escolheu uma turma sugerida para algumas linhas (chave = número da linha)
    const overrides: ImportOverrides = {};
    if (b?.overrides && typeof b.overrides === 'object') {
      for (const [k, v] of Object.entries(b.overrides as Record<string, { classId?: unknown; ignoreTeacher?: unknown }>)) {
        const line = Number(k);
        if (Number.isInteger(line) && v && typeof v === 'object') overrides[line] = { classId: typeof v.classId === 'string' ? v.classId : undefined, ignoreTeacher: v.ignoreTeacher === true };
      }
    }
    if (b.commit !== true) {
      const a = await analyzeImport(source, overrides);
      return a.error ? NextResponse.json({ error: a.error }, { status: 400 }) : NextResponse.json({ rows: a.rows });
    }
    const r = await runImport(source, overrides);
    if ('error' in r && r.error) return NextResponse.json({ error: r.error }, { status: 400 });
    const failed = r.rows.filter((x) => x.status === 'error').length;
    const existing = r.rows.filter((x) => x.status === 'exists').length;
    const waiting = r.rows.filter((x) => x.status === 'move' || x.status === 'similar').length;
    await prisma.auditLog.create({ data: {
      actorId: s.id, actorName: s.name, action: 'Alunos importados por planilha', entityId: 'import',
      summary: `Importação: ${r.created} cadastrados, ${existing} já existiam, ${waiting} aguardando decisão, ${failed} recusados`, reason: null,
    } });
    return NextResponse.json({ created: r.created, pending: r.pending, rows: r.rows });
  } catch (e) {
    // mensagens de leitura do arquivo (xlsx inválido, linhas demais) são seguras para mostrar
    const msg = e instanceof Error && /planilha|arquivo|linhas/i.test(e.message) ? e.message : 'Não foi possível importar a planilha.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

import { describe, expect, test } from 'bun:test';
import ExcelJS from 'exceljs';
import { buildTemplate, xlsxToTable } from '@/lib/spreadsheet';

const classes = [{ name: 'BL 2026 08h30 Sab', teacher: 'João Carlos' }, { name: 'BL 2026 10h30 Sab', teacher: 'Jônatas' }];

describe('planilha Excel de alunos', () => {
  test('o modelo tem as 3 abas, a lista de turmas e o professor automático', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await buildTemplate(classes)) as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Alunos', 'Turmas', 'Como preencher']);
    const alunos = wb.getWorksheet('Alunos')!;
    expect(alunos.getRow(1).values).toEqual([undefined, 'Nome do aluno', 'Telefone do responsável (com DDD)', 'Turma', 'Professor (aparece sozinho)', 'Nome do responsável (opcional)', 'Nascimento (dd/mm/aaaa, opcional)']);
    expect(alunos.getCell('C2').dataValidation.formulae).toEqual(['Turmas!$A$2:$A$3']);
    expect((alunos.getCell('D2').value as { formula: string }).formula).toContain('VLOOKUP(C2,Turmas!$A$2:$B$3');
    expect(alunos.getCell('B2').numFmt).toBe('@');
    const turmas = wb.getWorksheet('Turmas')!;
    expect(turmas.getCell('A3').value).toBe('BL 2026 10h30 Sab');
    expect(turmas.getCell('B3').value).toBe('Jônatas');
  });

  test('o modelo vazio vira uma tabela só com o cabeçalho (nenhum aluno)', async () => {
    const table = await xlsxToTable(await buildTemplate(classes));
    const filled = table.filter((r) => r.some((c) => c !== ''));
    expect(filled.length).toBe(1);
  });

  test('lê telefone digitado como número, data do Excel e professor vindo de fórmula', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Alunos');
    ws.addRow(['Nome do aluno', 'Telefone do responsável (com DDD)', 'Turma', 'Professor (aparece sozinho)', 'Nome do responsável (opcional)', 'Nascimento (dd/mm/aaaa, opcional)']);
    ws.addRow(['Maria Souza', 81999998888, 'BL 2026 08h30 Sab', { formula: 'X', result: 'João Carlos' }, { richText: [{ text: 'Ana ' }, { text: 'Souza' }] }, new Date(Date.UTC(2016, 2, 15))]);
    ws.addRow(['', '', '', { formula: 'X', result: '' }, '', '']);
    const table = await xlsxToTable(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(table[1]).toEqual(['Maria Souza', '81999998888', 'BL 2026 08h30 Sab', 'João Carlos', 'Ana Souza', '15/03/2016']);
    expect(table[2].every((c) => c === '')).toBe(true);
  });

  test('data de nascimento guardada como número de série do Excel', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Alunos');
    ws.addRow(['Nome do aluno', 'Telefone', 'Turma', 'Nascimento']);
    ws.addRow(['Clara', 81988776655, 'T', 42189]); // 04/07/2015
    const table = await xlsxToTable(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(table[1][3]).toBe('04/07/2015');
    expect(table[1][1]).toBe('81988776655');
  });

  test('arquivo que não é planilha dá mensagem clara', async () => {
    await expect(xlsxToTable(Buffer.from('isto não é um xlsx'))).rejects.toThrow(/Não consegui abrir/);
  });
});

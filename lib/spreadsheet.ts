import type { Cell } from 'exceljs';

export const MAX_SHEET_ROWS = 2000;
export const TEMPLATE_ROWS = 300;

/** Texto de uma célula do Excel: número (telefone digitado sem aspas), data, fórmula (usa o resultado) ou texto rico. */
function cellText(cell: Cell): string {
  const read = (v: unknown): string => {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return `${String(v.getUTCDate()).padStart(2, '0')}/${String(v.getUTCMonth() + 1).padStart(2, '0')}/${v.getUTCFullYear()}`;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return '';
      // data do Excel guardada como número de série (20000 a 80000 = anos 1954 a 2118); telefone nunca tem só 5 dígitos
      if (Number.isInteger(v) && v >= 20000 && v <= 80000) return read(new Date(Date.UTC(1899, 11, 30) + v * 86_400_000));
      return String(v);
    }
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'boolean') return '';
    if (typeof v === 'object') {
      const o = v as { result?: unknown; richText?: { text: string }[]; text?: unknown };
      if ('result' in o) return read(o.result);
      if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join('').trim();
      if ('text' in o) return read(o.text);
    }
    return '';
  };
  return read(cell.value);
}

/** Lê o .xlsx enviado (aba "Alunos", ou a primeira) e devolve uma tabela de textos, como se fosse um CSV. */
export async function xlsxToTable(buffer: Buffer | Uint8Array): Promise<string[][]> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buffer as unknown as ArrayBuffer); } catch { throw new Error('Não consegui abrir esse arquivo. Envie a planilha do modelo (.xlsx) ou um CSV.'); }
  const ws = wb.getWorksheet('Alunos') ?? wb.worksheets[0];
  if (!ws) throw new Error('A planilha não tem nenhuma aba.');
  if (ws.rowCount > MAX_SHEET_ROWS) throw new Error(`A planilha tem linhas demais (${ws.rowCount}). Envie até 300 alunos por vez.`);
  const cols = Math.min(Math.max(ws.columnCount, 1), 20);
  const rows: string[][] = [];
  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const cells: string[] = [];
    for (let c = 1; c <= cols; c++) cells.push(cellText(row.getCell(c)));
    rows.push(cells);
  }
  return rows;
}

export type TemplateClass = { name: string; teacher: string };

/** Modelo de planilha com as turmas e professores de hoje: escolhe a turma na lista e o professor aparece sozinho. */
export async function buildTemplate(classes: TemplateClass[]): Promise<Buffer> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Fuctura Kids';
  const purple = 'FF4B2FBF';

  const ws = wb.addWorksheet('Alunos', { views: [{ state: 'frozen', ySplit: 1 }], properties: { tabColor: { argb: purple } } });
  ws.columns = [
    { header: 'Nome do aluno', width: 34 },
    { header: 'Telefone do responsável (com DDD)', width: 24 },
    { header: 'Turma', width: 36 },
    { header: 'Professor (aparece sozinho)', width: 28 },
    { header: 'Nome do responsável (opcional)', width: 30 },
    { header: 'Nascimento (dd/mm/aaaa, opcional)', width: 26 },
  ];
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  const head = ws.getRow(1);
  head.height = 42;
  head.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: purple } };
    c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });
  const last = TEMPLATE_ROWS + 1;
  const turmasEnd = Math.max(classes.length + 1, 2);
  const thin = { style: 'thin' as const, color: { argb: 'FFD9D9E3' } };
  for (let r = 2; r <= last; r++) {
    const row = ws.getRow(r);
    for (let c = 1; c <= 6; c++) {
      const cell = row.getCell(c);
      cell.border = { top: thin, bottom: thin, left: thin, right: thin };
      cell.alignment = { vertical: 'middle' };
      if (c === 2 || c === 6) cell.numFmt = '@'; // texto: o Excel não vira número científico nem troca a data
    }
    row.getCell(4).value = { formula: `IF(C${r}="","",IFERROR(VLOOKUP(C${r},Turmas!$A$2:$B$${turmasEnd},2,FALSE),""))`, result: '' };
    row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F0FA' } };
    row.getCell(4).font = { color: { argb: 'FF555570' } };
    row.getCell(3).dataValidation = {
      type: 'list', allowBlank: true, formulae: [`Turmas!$A$2:$A$${turmasEnd}`], showErrorMessage: true, errorStyle: 'stop',
      errorTitle: 'Turma não encontrada', error: 'Escolha uma turma da lista.',
    };
    row.getCell(2).dataValidation = {
      type: 'textLength', operator: 'between', formulae: [10, 14], allowBlank: true, showErrorMessage: true, errorStyle: 'warning',
      errorTitle: 'Telefone', error: 'Digite o telefone com DDD, só números. Ex.: 81999998888.',
    };
  }

  const turmas = wb.addWorksheet('Turmas', { properties: { tabColor: { argb: 'FF888899' } } });
  turmas.columns = [{ header: 'Turma', width: 40 }, { header: 'Professor', width: 30 }];
  turmas.getRow(1).font = { bold: true };
  turmas.getRow(1).eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6E6F0' } }; });
  classes.forEach((c, i) => { turmas.getRow(i + 2).getCell(1).value = c.name; turmas.getRow(i + 2).getCell(2).value = c.teacher; });

  const help = wb.addWorksheet('Como preencher', { properties: { tabColor: { argb: 'FFFFB800' } } });
  help.getColumn(1).width = 100;
  const lines: [string, boolean][] = [
    ['Como preencher a planilha de alunos', true],
    ['', false],
    ['1. Use só a aba "Alunos". Uma linha por aluno, a partir da linha 2.', false],
    ['2. Nome do aluno: o nome completo da criança.', false],
    ['3. Telefone: o do responsável, com DDD e só números (ex.: 81999998888). É o login da criança.', false],
    ['4. Turma: clique na célula e escolha na lista. O professor aparece sozinho ao lado.', false],
    ['5. Responsável e nascimento são opcionais. Nascimento no formato dd/mm/aaaa (ex.: 15/03/2016).', false],
    ['6. Irmãos podem ter o mesmo telefone, desde que os nomes sejam diferentes.', false],
    ['7. Salve o arquivo (.xlsx) e envie em Alunos > Importar planilha. A tela mostra uma prévia e só cadastra depois que você confirmar.', false],
    ['', false],
    ['Todos entram com o telefone do responsável e a senha tecnologia, e trocam a senha no primeiro acesso.', false],
    ['Até 300 alunos por envio. Não apague nem renomeie a aba "Turmas": é ela que alimenta a lista.', false],
  ];
  lines.forEach(([t, bold], i) => {
    const cell = help.getRow(i + 1).getCell(1);
    cell.value = t; cell.font = { bold, size: bold ? 14 : 11 }; cell.alignment = { wrapText: true, vertical: 'top' };
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

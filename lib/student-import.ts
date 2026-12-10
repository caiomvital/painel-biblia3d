import { prisma } from './prisma';
import { createStudentByDirector, studentPhone } from './academic-service';
import { parseBirthDate } from './kids-service';

export const MAX_IMPORT_ROWS = 300;
export const MAX_IMPORT_CHARS = 400_000;

export type ImportStatus = 'create' | 'exists' | 'error';
export type ImportRow = {
  line: number; name: string; phone: string; className: string; teacher: string; guardianName: string; birthDate: string;
  status: ImportStatus; message: string; classId?: string;
};

const strip = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Lê CSV (vírgula, ponto e vírgula ou tab; aspas; BOM; Windows ou Unix). Devolve as linhas com células cruas. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const delim = [';', '\t', ','].map((d) => [d, firstLine.split(d).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const HEADERS: Record<string, 'name' | 'phone' | 'className' | 'teacher' | 'guardianName' | 'birthDate'> = {
  nome: 'name', aluno: 'name', 'nome do aluno': 'name', crianca: 'name', 'nome da crianca': 'name',
  telefone: 'phone', celular: 'phone', whatsapp: 'phone', fone: 'phone', 'telefone do responsavel': 'phone', 'celular do responsavel': 'phone',
  turma: 'className', curso: 'className',
  professor: 'teacher', professora: 'teacher', 'nome do professor': 'teacher',
  responsavel: 'guardianName', 'nome do responsavel': 'guardianName',
  nascimento: 'birthDate', 'data de nascimento': 'birthDate', 'data nascimento': 'birthDate',
};
const REQUIRED: [string, string][] = [['name', 'nome'], ['phone', 'telefone'], ['className', 'turma'], ['teacher', 'professor']];

/** O professor da planilha só confere a turma: vale o nome igual, um contido no outro (ex.: "Prof. Teste A" e "Teste A") ou o login. */
export function teacherMatches(given: string, teacherName: string, teacherLogin: string): boolean {
  const g = strip(given); const n = strip(teacherName); const l = strip(teacherLogin);
  if (!g) return false;
  if (g === n || g === l) return true;
  const short = g.length <= n.length ? g : n; const long = g.length <= n.length ? n : g;
  return short.length >= 4 && long.includes(short);
}

export async function analyzeImport(source: string | string[][]): Promise<{ rows: ImportRow[]; error?: string }> {
  if (typeof source === 'string' && source.length > MAX_IMPORT_CHARS) return { rows: [], error: 'Arquivo grande demais. Envie até 300 alunos por vez.' };
  const table = (typeof source === 'string' ? parseCsv(source) : source).filter((r) => r.some((c) => c.trim() !== ''));
  if (table.length < 2) return { rows: [], error: 'A planilha está vazia. Preencha uma linha por aluno, depois do cabeçalho.' };
  const col: Partial<Record<(typeof HEADERS)[string], number>> = {};
  table[0].forEach((h, i) => { const k = HEADERS[strip(h.replace(/\([^)]*\)/g, ''))]; if (k && col[k] === undefined) col[k] = i; });
  const missing = REQUIRED.filter(([k]) => col[k as keyof typeof col] === undefined).map(([, label]) => label);
  if (missing.length) return { rows: [], error: `Faltam as colunas: ${missing.join(', ')}. Baixe o modelo para ver o cabeçalho certo.` };
  const body = table.slice(1);
  if (body.length > MAX_IMPORT_ROWS) return { rows: [], error: `A planilha tem ${body.length} alunos. Envie até ${MAX_IMPORT_ROWS} por vez.` };

  const classes = await prisma.class.findMany({ select: { id: true, name: true, code: true, status: true, teacher: { select: { user: { select: { name: true, email: true } } } } } });
  const byName = new Map<string, typeof classes>();
  for (const c of classes) for (const k of new Set([strip(c.name), strip(c.code)])) byName.set(k, [...(byName.get(k) ?? []), c]);

  const cell = (r: string[], k: keyof typeof col) => (col[k] === undefined ? '' : (r[col[k] as number] ?? '').trim());
  const parsed: ImportRow[] = body.map((r, i) => ({
    line: i + 2, name: cell(r, 'name').replace(/\s+/g, ' '), phone: cell(r, 'phone'), className: cell(r, 'className'), teacher: cell(r, 'teacher'),
    guardianName: cell(r, 'guardianName'), birthDate: cell(r, 'birthDate'), status: 'create' as ImportStatus, message: '',
  }));

  // alunos que já existem: mesmo telefone e mesmo nome
  const phones = new Set<string>();
  for (const p of parsed) { try { phones.add(studentPhone(p.phone)); } catch { /* o erro aparece abaixo */ } }
  const known = phones.size ? await prisma.student.findMany({
    where: { guardianPhone: { in: Array.from(phones) } },
    select: { guardianPhone: true, user: { select: { name: true } }, enrollments: { where: { status: 'ACTIVE' }, select: { class: { select: { name: true } } }, take: 1 } },
  }) : [];
  const knownMap = new Map(known.map((k) => [`${k.guardianPhone}|${strip(k.user.name)}`, k.enrollments[0]?.class.name ?? null]));

  const seen = new Map<string, number>();
  for (const p of parsed) {
    const fail = (m: string) => { p.status = 'error'; p.message = m; };
    if (p.name.length < 2 || p.name.length > 120) { fail('Nome inválido (de 2 a 120 letras).'); continue; }
    let phone: string;
    try { phone = studentPhone(p.phone); } catch { fail('Telefone inválido. Use DDD + número, ex.: 81995474295.'); continue; }
    p.phone = phone;
    if (!p.className) { fail('Informe a turma.'); continue; }
    const found = byName.get(strip(p.className)) ?? [];
    if (found.length === 0) { fail(`A turma "${p.className}" não existe.`); continue; }
    if (found.length > 1) { fail(`Há mais de uma turma chamada "${p.className}".`); continue; }
    const cls = found[0];
    if (cls.status === 'FINISHED') { fail(`A turma ${cls.name} está encerrada.`); continue; }
    // O professor só confere a turma: em branco não confere nada (a planilha Excel o preenche sozinha); preenchido, tem de ser o da turma.
    if (p.teacher) {
      const tName = cls.teacher?.user.name ?? '';
      if (!tName) { fail(`A turma ${cls.name} ainda não tem professor.`); continue; }
      if (!teacherMatches(p.teacher, tName, cls.teacher?.user.email ?? '')) { fail(`O professor da turma ${cls.name} é ${tName}, não ${p.teacher}.`); continue; }
    }
    if (p.birthDate && !parseBirthDate(p.birthDate)) { fail('Nascimento inválido. Use dd/mm/aaaa.'); continue; }
    p.classId = cls.id;
    const key = `${phone}|${strip(p.name)}`;
    if (seen.has(key)) { fail(`Repetido na planilha (linha ${seen.get(key)}).`); continue; }
    seen.set(key, p.line);
    if (knownMap.has(key)) { p.status = 'exists'; const cur = knownMap.get(key); p.message = cur ? `Já cadastrado (turma atual: ${cur}). Nada será alterado.` : 'Já cadastrado, sem turma. Nada será alterado.'; continue; }
    p.message = 'Será cadastrado.';
  }
  return { rows: parsed };
}

/** Cadastra as linhas válidas (revalida tudo no servidor: nunca confia na prévia). Cada aluno entra com a senha padrão e já pode acessar. */
export async function runImport(source: string | string[][]) {
  const a = await analyzeImport(source);
  if (a.error) return { error: a.error, rows: [] as ImportRow[], created: 0 };
  let created = 0;
  for (const p of a.rows) {
    if (p.status !== 'create' || !p.classId) continue;
    try {
      const s = await createStudentByDirector({ name: p.name, email: p.phone, classId: p.classId, released: true });
      const data: { guardianName?: string; birthDate?: Date } = {};
      if (p.guardianName) data.guardianName = p.guardianName.slice(0, 120);
      const birth = p.birthDate ? parseBirthDate(p.birthDate) : null;
      if (birth) data.birthDate = birth;
      if (Object.keys(data).length) await prisma.student.update({ where: { id: s.id }, data });
      p.message = 'Cadastrado.'; created++;
    } catch (e) {
      p.status = 'error'; p.message = e instanceof Error && e.message ? e.message.slice(0, 160) : 'Não foi possível cadastrar.';
    }
  }
  return { rows: a.rows, created };
}

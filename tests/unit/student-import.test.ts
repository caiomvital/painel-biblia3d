import { describe, expect, test } from 'bun:test';
import { parseCsv, teacherMatches } from '@/lib/student-import';

describe('importação de alunos por planilha', () => {
  test('lê ponto e vírgula, aspas e BOM do Excel', () => {
    const rows = parseCsv('﻿nome;telefone;turma\r\n"Souza; Maria";81999998888;"BL ""A"""\r\n');
    expect(rows).toEqual([['nome', 'telefone', 'turma'], ['Souza; Maria', '81999998888', 'BL "A"']]);
  });
  test('lê vírgula e tab, e linha final sem quebra', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']]);
    expect(parseCsv('a\tb\n1\t2\n')).toEqual([['a', 'b'], ['1', '2']]);
  });
  test('o professor da planilha só confere a turma', () => {
    expect(teacherMatches('Prof. Teste A', 'Prof. Teste A', 'teste.profa')).toBe(true);
    expect(teacherMatches('teste a', 'Prof. Teste A', 'x')).toBe(true);
    expect(teacherMatches('Joao Carlos', 'João Carlos', 'joao.professor')).toBe(true);
    expect(teacherMatches('joao.professor', 'João Carlos', 'joao.professor')).toBe(true);
    expect(teacherMatches('Ana', 'João Carlos', 'joao.professor')).toBe(false);
    expect(teacherMatches('', 'João Carlos', 'joao.professor')).toBe(false);
  });
});

import { describe, expect, test } from 'bun:test';
import { cleanSyllabus } from '@/lib/syllabus';

describe('cleanSyllabus', () => {
  test('limpa espaços, descarta tópicos vazios e mantém a ordem', () => {
    const r = cleanSyllabus({ modules: [{ title: '  Gênesis  ', description: ' Começo ', topics: ['Criação', ' ', ' Noé '] }, { title: 'Êxodo', topics: [] }] });
    expect(r).toEqual([
      { title: 'Gênesis', description: 'Começo', topics: ['Criação', 'Noé'] },
      { title: 'Êxodo', description: null, topics: [] },
    ]);
  });
  test('recusa título curto ou lista inválida', () => {
    expect(() => cleanSyllabus({ modules: [{ title: 'ab' }] })).toThrow();
    expect(() => cleanSyllabus({})).toThrow();
  });
  test('limita módulos e tópicos', () => {
    expect(() => cleanSyllabus({ modules: Array.from({ length: 81 }, () => ({ title: 'Módulo' })) })).toThrow();
    expect(() => cleanSyllabus({ modules: [{ title: 'Módulo', topics: Array.from({ length: 21 }, (_, i) => `t${i}`) }] })).toThrow();
  });
});

import { lessonsForSuffix } from '@/lib/syllabus-b3d50';
describe('aulas do Diógenes', () => {
  for (const suf of ['A', 'B', 'C'] as const) {
    test(`a lista da turma ${suf} passa na validação e traz as aulas sem sufixo`, () => {
      const list = lessonsForSuffix(suf);
      expect(list.length).toBeGreaterThan(10);
      expect(list.some((l) => l.code === '050')).toBe(true);
      expect(list.every((l) => l.suffix === '' || l.suffix === suf)).toBe(true);
      expect(() => cleanSyllabus({ modules: list.map((l) => ({ title: l.title, description: '', topics: l.topics })) })).not.toThrow();
    });
  }
});

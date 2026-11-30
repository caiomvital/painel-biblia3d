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
    expect(() => cleanSyllabus({ modules: Array.from({ length: 41 }, () => ({ title: 'Módulo' })) })).toThrow();
    expect(() => cleanSyllabus({ modules: [{ title: 'Módulo', topics: Array.from({ length: 21 }, (_, i) => `t${i}`) }] })).toThrow();
  });
});

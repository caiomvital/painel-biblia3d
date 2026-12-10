import { describe, expect, test } from 'bun:test';
import { classTokens, nameSimilarity, suggestClasses } from '@/lib/class-suggest';

const classes = [
  { id: '1', name: 'BL 2026 08h30 Sab', teacher: 'Jonatas' },
  { id: '2', name: 'BL 2026 10h30 Sab', teacher: 'Jonatas' },
  { id: '3', name: 'BL 2026 13h30 Sab', teacher: 'Jonatas' },
  { id: '4', name: 'BL 2026 14h Ter', teacher: 'Joao Carlos' },
  { id: '5', name: 'BL 2026 15h30 Sab', teacher: 'Jonatas' },
];

describe('você quis dizer: turma', () => {
  test('padroniza dia, hora e acento', () => {
    expect(classTokens('BL 2026 8h30 Sábado')).toEqual(['bl', '2026', '08h30', 'sab']);
    expect(classTokens('bl 2026 14h Terça-feira')).toEqual(['bl', '2026', '14h', 'ter']);
    expect(classTokens('BL 2026 8:30 sab')).toEqual(['bl', '2026', '08h30', 'sab']);
  });
  test('"Terça" e "14h" apontam a turma de terça', () => {
    expect(suggestClasses('BL 2026 14h Terça', classes).best?.id).toBe('4');
  });
  test('erro de digitação no dia ainda aponta a turma certa', () => {
    expect(suggestClasses('BL 2026 08h30 Sba', classes).best?.id).toBe('1');
    expect(suggestClasses('Bl 2026 8h30 sabado', classes).best?.id).toBe('1');
  });
  test('hora diferente não é confundida: 9h30 não vira 10h30', () => {
    expect(suggestClasses('BL 2026 09h30 Sab', classes).best).toBeNull();
  });
  test('com dúvida (3 turmas de sábado) só mostra as opções, não escolhe', () => {
    const s = suggestClasses('BL 2026 Sab', classes);
    expect(s.best).toBeNull();
    expect(s.options.length).toBeGreaterThanOrEqual(3);
  });
  test('texto sem relação não sugere nada', () => {
    const s = suggestClasses('Inglês Avançado', classes);
    expect(s.best).toBeNull();
    expect(s.options).toEqual([]);
  });
});

describe('aluno de nome parecido', () => {
  test('mesmo nome, com acento ou maiúscula diferente, vale 1', () => {
    expect(nameSimilarity('JULIA RIBEIRO SOUZA LEAO', 'Júlia Ribeiro Souza Leão')).toBe(1);
  });
  test('uma letra trocada no sobrenome fica acima de 0,9', () => {
    expect(nameSimilarity('Bernardo Oliveira Chavez', 'Bernardo Oliveira Chaves')).toBeGreaterThanOrEqual(0.9);
  });
  test('irmãos com primeiro nome diferente não são parecidos', () => {
    expect(nameSimilarity('Bento Oliveira Chaves', 'Bernardo Oliveira Chavez')).toBeLessThan(0.9);
  });
});

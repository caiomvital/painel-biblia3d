import { describe, expect, test } from 'bun:test';
import { secondsToAdd, studiedEnough, TaskError, validateTaskInput } from '@/lib/task-rules';

const ok = { title: 'Ler Gênesis 1', minMinutes: 15, rewardCoins: 20, classId: 'c1' };

describe('validateTaskInput', () => {
  test('aceita uma tarefa certa e limpa os textos', () => {
    expect(validateTaskInput({ ...ok, title: '  Ler Gênesis 1  ', description: '  leia com calma ' })).toEqual({
      title: 'Ler Gênesis 1', description: 'leia com calma', minMinutes: 15, rewardCoins: 20, classId: 'c1',
    });
  });
  test('descrição vazia vira nula e turma vazia vira "todas"', () => {
    const r = validateTaskInput({ ...ok, description: '   ', classId: '' });
    expect(r.description).toBeNull();
    expect(r.classId).toBeNull();
  });
  test('recusa título curto, tempo e fichas fora do limite', () => {
    expect(() => validateTaskInput({ ...ok, title: 'Oi' })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, minMinutes: 4 })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, minMinutes: 181 })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, rewardCoins: 0 })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, rewardCoins: 501 })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, minMinutes: 10.5 })).toThrow(TaskError);
    expect(() => validateTaskInput({ ...ok, minMinutes: 'abc' })).toThrow(TaskError);
  });
});

describe('secondsToAdd', () => {
  const now = new Date('2027-01-05T12:00:00Z');
  test('soma o tempo desde o último aviso quando é recente', () => {
    expect(secondsToAdd(new Date('2027-01-05T11:59:30Z'), now)).toBe(30);
  });
  test('não soma se a lacuna passou de 2 minutos (aba fechada ou dormindo)', () => {
    expect(secondsToAdd(new Date('2027-01-05T11:57:00Z'), now)).toBe(0);
  });
  test('não soma sem aviso anterior nem com relógio voltando', () => {
    expect(secondsToAdd(null, now)).toBe(0);
    expect(secondsToAdd(new Date('2027-01-05T12:00:10Z'), now)).toBe(0);
  });
});

describe('studiedEnough', () => {
  test('só libera a entrega com o tempo mínimo completo', () => {
    expect(studiedEnough(14 * 60 + 59, 15)).toBe(false);
    expect(studiedEnough(15 * 60, 15)).toBe(true);
  });
});

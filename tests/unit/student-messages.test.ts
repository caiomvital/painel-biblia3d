import { describe, expect, test } from 'bun:test';
import { cleanMessage, MESSAGE_MAX_CHARS } from '../../lib/student-messages';

describe('recado para o aluno', () => {
  test('tira espaços sobrando e mantém as linhas', () => {
    expect(cleanMessage('  Ajuste   seu jogo  \n\n\n\n e fale com seu professor. ')).toBe('Ajuste seu jogo\n\ne fale com seu professor.');
  });
  test('recusa vazio', () => {
    expect(() => cleanMessage('  \n ')).toThrow('Escreva o recado.');
    expect(() => cleanMessage(undefined)).toThrow('Escreva o recado.');
  });
  test('recusa longo demais', () => {
    expect(() => cleanMessage('a'.repeat(MESSAGE_MAX_CHARS + 1))).toThrow('até');
    expect(cleanMessage('a'.repeat(MESSAGE_MAX_CHARS))).toHaveLength(MESSAGE_MAX_CHARS);
  });
});

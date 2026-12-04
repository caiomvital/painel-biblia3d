import { expect, test } from 'bun:test';
import { projectSlugBase } from '@/lib/slug';

test('com telefone: primeiro nome + 8 últimos dígitos + título', () => {
  expect(projectSlugBase('Bernardo Neves Vital', 'Corrida de Foguete', '81995474295')).toBe('bernardo-95474295-corrida-de-foguete');
  expect(projectSlugBase('Bernardo Neves Vital', 'Jogo', '(81) 99547-4295')).toBe('bernardo-95474295-jogo');
});
test('sem telefone (ou curto): continua com as iniciais', () => {
  expect(projectSlugBase('Bernardo Neves Vital', 'Jogo')).toBe('bernardo-nv-jogo');
  expect(projectSlugBase('Bernardo Neves Vital', 'Jogo', '1234')).toBe('bernardo-nv-jogo');
});

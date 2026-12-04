import { describe, expect, it } from 'bun:test';
import { escolherAluno, nomeBate, parseNomeArquivo } from '@/lib/enviar-rapido';

describe('parseNomeArquivo', () => {
  it('telefone e nome em qualquer ordem', () => {
    expect(parseNomeArquivo('81995173724 Bernardo Neves.html')).toMatchObject({ phone: '81995173724', name: 'Bernardo Neves', title: 'Jogo de Bernardo' });
    expect(parseNomeArquivo('Julia_Ribeiro-96720134.html')).toMatchObject({ phone: '96720134', name: 'Julia Ribeiro' });
    expect(parseNomeArquivo('(81) 99517-3724 - Davi.html')).toMatchObject({ phone: '81995173724', name: 'Davi' });
  });
  it('sem telefone', () => {
    expect(parseNomeArquivo('Davi.html')).toMatchObject({ phone: null, name: 'Davi' });
    expect(parseNomeArquivo('jogo.html').name).toBe('jogo');
  });
});

describe('nomeBate / escolherAluno', () => {
  it('ignora acento e aceita só parte do nome', () => {
    expect(nomeBate('julia ribeiro', 'Julia Ribeiro Souza Leão')).toBe(true);
    expect(nomeBate('Júlia', 'Julia Ribeiro Souza Leão')).toBe(true);
    expect(nomeBate('Pedro', 'Julia Ribeiro Souza Leão')).toBe(false);
    expect(nomeBate('', 'Julia')).toBe(false);
  });
  const irmaos = [{ id: 'a', name: 'Bento Oliveira Chaves', phoneEnd: '8445', className: null }, { id: 'b', name: 'Bernardo Oliveira Chavez', phoneEnd: '8445', className: null }];
  it('irmãos com o mesmo telefone: o nome decide', () => {
    expect(escolherAluno(irmaos, parseNomeArquivo('81998768445 Bento.html'))?.id).toBe('a');
    expect(escolherAluno(irmaos, parseNomeArquivo('81998768445 Bernardo Oliveira.html'))?.id).toBe('b');
  });
  it('ambíguo ou sem acerto: não escolhe', () => {
    expect(escolherAluno(irmaos, parseNomeArquivo('81998768445 Oliveira.html'))).toBeNull();
    expect(escolherAluno(irmaos, parseNomeArquivo('81998768445 Maria.html'))).toBeNull();
  });
});

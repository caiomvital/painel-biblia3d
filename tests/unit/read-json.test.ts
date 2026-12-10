import { describe, expect, test } from 'bun:test';
import { readJson } from '@/lib/read-json';

describe('readJson', () => {
  test('devolve o JSON quando a resposta é JSON', async () => {
    expect(await readJson(new Response('{"ok":true}'))).toEqual({ ok: true });
  });
  test('página de erro em HTML vira mensagem clara, não "Unexpected token"', async () => {
    const res = new Response('<html><head><title>502 Bad Gateway</title></head></html>', { status: 502 });
    await expect(readJson(res)).rejects.toThrow('O sistema está atualizando. Tente de novo em instantes.');
  });
  test('resposta que não é JSON, sem ser erro do servidor, tem mensagem própria', async () => {
    await expect(readJson(new Response('texto', { status: 200 }))).rejects.toThrow('Resposta inesperada do servidor. Tente de novo.');
  });
});

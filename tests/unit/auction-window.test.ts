import { describe, expect, test } from 'bun:test';

// Sem mock.module aqui: bun compartilha mocks entre arquivos e este teste só usa uma função pura.
const { isAuctionOpen, AUCTION_OPEN_HOUR_RECIFE } = await import('../../lib/auction-service');

/** Regra ORIGINAL (inline em placeAuctionBid antes da extração): recusava se a hora de Recife estivesse fora de 8h–18h. */
const originalRefuses = (nowMs: number) => { const h = new Date(nowMs - 3 * 3600 * 1000).getUTCHours(); return h < 8 || h >= 18; };

// Recife = UTC-3 (sem horário de verão): 08:00 em Recife = 11:00 UTC.
const recife = (iso: string) => Date.parse(`${iso}-03:00`);

const { bidWindowInfo } = await import('../../lib/auction-window');

describe('rótulos da janela (bidWindow) concordam com a função', () => {
  test('open vem de isAuctionOpen e os rótulos são 08:00 e 18:00', () => {
    expect(bidWindowInfo(recife('2026-11-14T10:00:00'))).toEqual({ open: true, opensAt: '08:00', closesAt: '18:00', timeZone: 'America/Recife' });
    expect(bidWindowInfo(recife('2026-11-14T20:00:00')).open).toBe(false);
  });
  test('em cada minuto do dia: aberto exatamente entre opensAt e closesAt (18h)', () => {
    const [oh] = bidWindowInfo().opensAt.split(':').map(Number);
    const [ch] = bidWindowInfo().closesAt.split(':').map(Number);
    for (let m = 0; m < 24 * 60; m++) {
      const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
      const expected = Math.floor(m / 60) >= oh && Math.floor(m / 60) < ch;
      expect(bidWindowInfo(recife(`2026-11-14T${hh}:${mm}:00`)).open).toBe(expected);
    }
  });
});

describe('janela de lances do leilão (fuso de Recife, UTC-3)', () => {
  test('abre às 8h em ponto, um segundo antes ainda está fechado', () => {
    expect(isAuctionOpen(recife('2026-11-14T07:59:59'))).toBe(false);
    expect(isAuctionOpen(recife('2026-11-14T08:00:00'))).toBe(true);
    expect(AUCTION_OPEN_HOUR_RECIFE).toBe(8);
  });
  test('continua aberta até 17:59:59 e fecha às 18h de Recife', () => {
    expect(isAuctionOpen(recife('2026-11-14T17:59:59'))).toBe(true);
    expect(isAuctionOpen(recife('2026-11-14T18:00:00'))).toBe(false);
    expect(isAuctionOpen(recife('2026-11-15T03:00:00'))).toBe(false);
  });
  test('o "8h" é a hora LOCAL de Recife, não o UTC puro', () => {
    expect(isAuctionOpen(Date.parse('2026-11-14T08:00:00Z'))).toBe(false); // 5h em Recife
    expect(isAuctionOpen(Date.parse('2026-11-14T11:00:00Z'))).toBe(true); // 8h em Recife
    expect(isAuctionOpen(Date.parse('2026-11-14T20:59:59Z'))).toBe(true); // 17:59:59 em Recife
    expect(isAuctionOpen(Date.parse('2026-11-14T21:00:00Z'))).toBe(false); // 18h em Recife
  });
  test('mesmo comportamento em qualquer época do ano (sem horário de verão)', () => {
    for (const day of ['2026-01-15', '2026-07-15', '2026-10-19', '2026-12-31']) {
      expect(isAuctionOpen(recife(`${day}T07:59:59`))).toBe(false);
      expect(isAuctionOpen(recife(`${day}T08:00:00`))).toBe(true);
    }
  });
  test('resultado IDÊNTICO à regra original, minuto a minuto, em 14 dias', () => {
    const start = Date.parse('2026-11-01T00:00:00Z');
    for (let m = 0; m < 14 * 24 * 60; m++) {
      const t = start + m * 60_000;
      expect(isAuctionOpen(t)).toBe(!originalRefuses(t));
    }
  });
  test('sem argumento usa o relógio atual (Date.now)', () => {
    const realNow = Date.now;
    try {
      Date.now = () => recife('2026-11-14T10:30:00');
      expect(isAuctionOpen()).toBe(true);
      Date.now = () => recife('2026-11-14T20:30:00');
      expect(isAuctionOpen()).toBe(false);
    } finally {
      Date.now = realNow;
    }
  });
});

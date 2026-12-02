import { isAuctionOpen } from './auction-service';

/**
 * Informação da janela de lances para a tela (campo aditivo `bidWindow` de GET /api/auction).
 * `open` vem de isAuctionOpen() (a mesma função que valida o lance no servidor).
 * `opensAt`/`closesAt` são só os rótulos dessa mesma regra (Recife, UTC-3): abre às 08:00 e fecha às 18:00.
 * Um teste percorre todos os minutos do dia e garante que os rótulos concordam com a função.
 */
export function bidWindowInfo(nowMs: number = Date.now()) {
  return { open: isAuctionOpen(nowMs), opensAt: '08:00', closesAt: '18:00', timeZone: 'America/Recife' };
}

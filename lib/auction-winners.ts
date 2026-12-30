import { prisma } from './prisma';

const WIN_PREFIX = 'AUCTION_WIN_';

export type AuctionWinner = {
  itemId: string;
  itemTitle: string;
  seasonTitle: string;
  studentId: string;
  studentName: string;
  className: string | null;
  amount: number;
  wonAt: string;
  /** Quantos lotes essa criança já ganhou no total. */
  totalWins: number;
};

/**
 * Quem arrematou cada lote. A fonte é o débito definitivo gravado ao encerrar o lote
 * (CoinTransaction SPENT com referência AUCTION_WIN_<lote>): só existe para lote com vencedor e nunca duplica.
 * Mais recentes primeiro.
 */
export async function listAuctionWinners(): Promise<AuctionWinner[]> {
  const wins = await prisma.coinTransaction.findMany({
    where: { originReference: { startsWith: WIN_PREFIX } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: {
      amount: true,
      createdAt: true,
      originReference: true,
      studentId: true,
      student: {
        select: {
          user: { select: { name: true } },
          enrollments: {
            where: { status: 'ACTIVE' },
            select: { class: { select: { name: true, code: true } } },
          },
        },
      },
    },
  });
  const itemIds = wins.map((w) => (w.originReference ?? '').slice(WIN_PREFIX.length));
  const items = await prisma.auctionItem.findMany({
    where: { id: { in: itemIds } },
    select: { id: true, title: true, season: { select: { title: true } } },
  });
  const itemById = new Map(items.map((i) => [i.id, i]));
  const winsByStudent = new Map<string, number>();
  for (const w of wins) winsByStudent.set(w.studentId, (winsByStudent.get(w.studentId) ?? 0) + 1);
  return wins.map((w) => {
    const itemId = (w.originReference ?? '').slice(WIN_PREFIX.length);
    const item = itemById.get(itemId);
    // turma do dia (a turma geral Academia Bíblia 3D não ajuda a identificar a criança)
    const regular = w.student.enrollments.map((e) => e.class).find((c) => c.code !== 'B3D-ACAD');
    return {
      itemId,
      itemTitle: item?.title ?? 'Lote apagado',
      seasonTitle: item?.season.title ?? '',
      studentId: w.studentId,
      studentName: w.student.user.name,
      className: regular?.name ?? null,
      amount: Math.abs(w.amount),
      wonAt: w.createdAt.toISOString(),
      totalWins: winsByStudent.get(w.studentId) ?? 1,
    };
  });
}

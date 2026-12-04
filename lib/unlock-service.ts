import { prisma } from '@/lib/prisma';
import { levelFromXp } from '@/lib/level';
import { THEMES } from '@/lib/game-themes';
import { AVATAR_UNLOCKS, UNLOCK_PREFIX, avatarKey, themeKey } from '@/lib/unlocks';

/** Preço (moedas) de uma chave comprável, ou null se a chave não existe ou não é de compra. */
export function priceOf(key: string): number | null {
  if (key.startsWith('avatar:')) { const r = AVATAR_UNLOCKS[key.slice(7)]; return r?.closed ? null : r?.price ?? null; }
  if (key.startsWith('theme:')) return THEMES.find((t) => t.id === key.slice(6))?.price ?? null;
  return null;
}

/** Chaves que o aluno já comprou (`avatar:davi-rei`, `theme:floresta`…). */
export async function ownedUnlocks(studentId: string): Promise<string[]> {
  const rows = await prisma.coinTransaction.findMany({ where: { studentId, originReference: { startsWith: UNLOCK_PREFIX } }, select: { originReference: true } });
  return rows.map((r) => (r.originReference as string).slice(UNLOCK_PREFIX.length));
}

export async function ownedUnlocksForUser(userId: string): Promise<string[]> {
  const s = await prisma.student.findUnique({ where: { userId }, select: { id: true } });
  return s ? ownedUnlocks(s.id) : [];
}

/** Compra com moedas, de uma vez só (idempotente: uma por aluno e por chave). Usa as moedas livres (sem as reservadas em lances). */
export async function purchaseUnlock(studentId: string, key: unknown): Promise<{ owned: boolean; price: number }> {
  if (typeof key !== 'string') throw new Error('Escolha o que comprar.');
  const price = priceOf(key);
  if (price === null) throw new Error('Esse item não está à venda.');
  const originReference = `${UNLOCK_PREFIX}${key}`;
  try {
    await prisma.$transaction(async (tx) => {
      const done = await tx.coinTransaction.findUnique({ where: { studentId_originReference: { studentId, originReference } } });
      if (done) return;
      const student = await tx.student.findUniqueOrThrow({ where: { id: studentId }, select: { coinBalance: true } });
      const reserved = (await tx.coinReservation.aggregate({ where: { studentId, status: 'ACTIVE' }, _sum: { amount: true } }))._sum.amount ?? 0;
      if (student.coinBalance - reserved < price) throw new Error(`Faltam ${price - (student.coinBalance - reserved)} moedas para comprar.`);
      await tx.coinTransaction.create({ data: { studentId, type: 'SPENT', amount: -price, description: `Desbloqueio: ${key.replace(':', ' ')}`, originReference } });
      await tx.student.update({ where: { id: studentId }, data: { coinBalance: { decrement: price } } });
    });
  } catch (error: any) {
    if (error?.code === 'P2002' || String(error?.message).includes('Unique constraint')) return { owned: true, price }; // dois cliques ao mesmo tempo
    throw error;
  }
  return { owned: true, price };
}

export { avatarKey, themeKey, levelFromXp };

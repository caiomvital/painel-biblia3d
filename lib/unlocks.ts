/**
 * Desbloqueios de personalização (função pura, usada pelo servidor e pela tela).
 * Chave: `avatar:<tipo>` ou `theme:<id>`. Duas formas de abrir: chegar a um nível (conquista) ou comprar com moedas.
 * Quem comprou fica registrado como um débito `UNLOCK_<chave>` no extrato de moedas (um por aluno e por chave).
 */
export interface UnlockRule { level?: number; price?: number }

export const AVATAR_UNLOCKS: Record<string, UnlockRule> = {
  davi: { level: 3 },
  'davi-rei': { price: 100 },
  'lofi-dourado': { price: 200 },
};

/** Os baús só abrem a partir deste nível. Antes disso ficam trancados (o aluno continua ganhando, não perde nada). */
export const CHESTS_MIN_LEVEL = 50;

export const UNLOCK_PREFIX = 'UNLOCK_';
export const avatarKey = (kind: string) => `avatar:${kind}`;
export const themeKey = (id: string) => `theme:${id}`;

/** Aberto para este aluno? Livre, por nível ou já comprado. */
export function isUnlocked(rule: UnlockRule | undefined, key: string, level: number, owned: readonly string[]): boolean {
  if (!rule) return true;
  if (owned.includes(key)) return true;
  if (rule.price !== undefined) return false; // só comprando
  return level >= (rule.level ?? 1);
}

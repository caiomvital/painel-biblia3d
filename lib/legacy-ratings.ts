/**
 * Avaliações que o jogo já tinha ANTES do painel atual (jogo antigo, com muitas avaliações reais em outro lugar).
 * Aparecem como um rótulo à parte ("no jogo original") e nunca entram na média nem na contagem das estrelas dos alunos do painel.
 * Chave: endereço público (slug) do jogo.
 */
export const LEGACY_RATINGS: Record<string, { count: number; avg: number }> = {
  'jesus-jump': { count: 377, avg: 5 },
};

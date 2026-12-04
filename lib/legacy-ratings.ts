/**
 * Avaliações que o jogo já tinha ANTES do painel atual (jogo antigo, com muitas avaliações reais em outro lugar).
 * Entram na média e na contagem das estrelas junto com as avaliações novas dos alunos (média ponderada).
 * Chave: endereço público (slug) do jogo.
 */
export const LEGACY_RATINGS: Record<string, { count: number; avg: number }> = {
  'jesus-jump': { count: 377, avg: 5 },
  'aventuras-davi': { count: 295, avg: 5 },
};

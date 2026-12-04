'use client';

import React from 'react';

/**
 * Rodapé do painel do aluno. Sem texto visível (o Diógenes pediu para tirar a frase), mas mantém o easter egg:
 * ao tocar na área vazia, abre a comemoração do nível atual (ver LevelCelebration em StudentView).
 */
export function EasterFooter({ onOpen }: { onOpen: () => void }) {
  return (
    <footer className="pt-6 text-center">
      <button
        type="button"
        onClick={onOpen}
        data-testid="easter-footer"
        aria-label="Comemoração do nível"
        className="h-10 w-40 rounded-full focus-visible:outline-2 focus-visible:outline-white"
      />
    </footer>
  );
}

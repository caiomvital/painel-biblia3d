/* eslint-disable @next/next/no-img-element */
import React from 'react';
import { playSound } from './sound-store';

/** Botão de voltar: a setinha do Diógenes (a mesma do cronograma). O rótulo para leitor de tela continua "Voltar". */
export function BackArrow({ onClick, className = '', ...rest }: { onClick: () => void; className?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  return (
    <button type="button" aria-label="Voltar" onClick={() => { playSound('tap'); onClick(); }}
      className={`game-press block w-16 shrink-0 focus-visible:outline-3 focus-visible:outline-white ${className}`} {...rest}>
      <img src="/ui/seta-esq-v1.webp" alt="" draggable={false} className="block w-full" />
    </button>
  );
}

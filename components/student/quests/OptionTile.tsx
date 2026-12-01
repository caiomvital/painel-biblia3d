import React from 'react';

/** Opção grande (radio ou checkbox) que cabe bem no dedo. O estado aparece no marcador e na borda. */
export function OptionTile({ type, name, checked, onChange, children, state, look }: {
  type: 'radio' | 'checkbox'; name?: string; checked: boolean; onChange: () => void; children: React.ReactNode;
  /** Depois de conferir: a certa fica verde, a errada escolhida fica vermelha. */
  state?: 'right' | 'wrong' | 'other';
  /** 'quiz' = botão azul arredondado do Desafio (arte do mockup). */
  look?: 'quiz';
}) {
  if (look === 'quiz') {
    // Botão azul do mockup (imagem esticada nas laterais); certa = verde, errada = vermelha (mudando o tom da imagem).
    const filter = state === 'right' ? 'hue-rotate(-70deg) saturate(0.85) brightness(0.95)' : state === 'wrong' ? 'hue-rotate(150deg) saturate(0.85) brightness(1.05)' : state === 'other' ? 'grayscale(0.6) brightness(0.7)' : undefined;
    // Altura fixa: a arte do botão não pode esticar (senão a bolinha vira oval). Texto longo diminui a letra para caber.
    const len = typeof children === 'string' ? children.length : 0;
    const size = len <= 52 ? 'text-lg' : len <= 70 ? 'text-base' : len <= 96 ? 'text-sm' : 'text-xs';
    return (
      <label className={`relative flex h-[3.75rem] cursor-pointer items-center py-1 pl-[4.4rem] pr-[2rem] ${size} font-bold text-white focus-within:outline-3 focus-within:outline-white`}>
        <input type={type} name={name} checked={checked} onChange={onChange} className="peer sr-only" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 border-solid" style={{ borderWidth: '0 2rem 0 4.4rem', borderImage: 'url(/jornada/d-resposta.webp) 0 50 0 110 fill stretch', filter }} />
        <span aria-hidden="true" className="pointer-events-none absolute left-[1.65rem] top-1/2 grid size-[2.35rem] -translate-y-1/2 place-items-center rounded-full text-lg leading-none">
          {state === 'right' ? <span className="grid size-full place-items-center rounded-full bg-white text-[#12994a]">✔</span>
            : state === 'wrong' ? <span className="grid size-full place-items-center rounded-full bg-white text-[#c21f3a]">✘</span>
            : checked ? <span className="size-5 rounded-full bg-[#ffd23f]" /> : null}
        </span>
        <span className="relative min-w-0 flex-1 text-left leading-tight [text-shadow:0_2px_0_rgb(10_30_110/0.7)]">{children}</span>
      </label>
    );
  }
  return (
    <label
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-game border-2 px-4 py-2 text-base font-medium focus-within:outline-3 focus-within:outline-white ${
        state === 'right' ? 'border-game-success bg-game-success/20 text-game-ink' : state === 'wrong' ? 'border-game-danger bg-game-danger/20 text-game-ink'
          : state === 'other' ? 'border-game-line bg-game-surface-2 text-game-ink-dim opacity-70'
          : checked ? 'border-game-primary bg-game-primary/20 text-game-ink' : 'border-game-line bg-game-surface-2 text-game-ink-dim'
      }`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="size-5 shrink-0 accent-[var(--color-game-primary)]" />
      <span>{state === 'right' ? '✔ ' : state === 'wrong' ? '✘ ' : ''}{children}</span>
    </label>
  );
}

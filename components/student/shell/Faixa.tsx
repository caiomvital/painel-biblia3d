import React from 'react';

/** Faixa roxa do Diógenes com o Lofi apoiado nela e o título por cima. */
export function Faixa({ children, robo = true }: { children: React.ReactNode; robo?: boolean }) {
  return (
    <div className="relative mx-auto w-[min(100%,26rem)]">
      {robo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/ui/robo-faixa.webp" alt="" draggable={false} className="relative z-10 mx-auto -mb-[5%] w-[40%] drop-shadow-[0_0_14px_rgb(89_200_255/0.55)]" />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/ui/faixa-jornada.webp" alt="" draggable={false} className="relative w-full" />
      <h1 className="absolute inset-x-[18%] bottom-[6%] top-[36%] z-20 grid place-items-center text-center font-[family-name:var(--font-game-title)] text-2xl italic uppercase leading-none tracking-wide text-white [text-shadow:0_3px_0_rgb(40_20_120/0.9),0_0_10px_rgb(180_150_255/0.7)] sm:text-3xl">{children}</h1>
    </div>
  );
}

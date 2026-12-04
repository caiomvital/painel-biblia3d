import React from 'react';
import type { GameItem } from './api';
import { GAMES_TEXT as T } from './copy';

const COVERS = ['from-[#4a6fb0] to-[#243a5c]', 'from-[#2a82ee] to-[#1349a8]', 'from-[#1f9b46] to-[#0f672b]', 'from-[#f1700e] to-[#a8480a]', 'from-[#d6409f] to-[#7a1d5c]'];
const ICONS: [RegExp, string][] = [
  [/mem[óo]ria|par(es)?\b|carta/i, '/jogos/icone-cartas-v1.webp'], [/estrela/i, '/jogos/icone-estrela-v1.webp'], [/n[úu]mero|adivinh|\b123\b|conta|soma|mat/i, '/jogos/icone-numeros-v1.webp'],
  [/quiz|pergunta|b[íi]blia|vers[íi]culo/i, '📖'], [/palavra|letra|forca|ca[çc]a/i, '🔤'], [/corrida|corre|pula|jump/i, '🏃'],
  [/davi|golias|arca|no[ée]|jesus|moi/i, '✝️'], [/cobra|bola|tiro|nave|espa[çc]o/i, '🚀'], [/cor(es)?\b|pint/i, '🎨'],
];
const POOL = ['🎲', '🧩', '🎯', '🚀', '🦄', '🏆', '🎈', '🪄'];
const hash = (s: string) => Array.from(s).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Cinco estrelas. Com onRate o aluno toca para dar a nota; sem, só mostra a média. */
function Stars({ rating, ratings, mine, onRate, title }: { rating: number; ratings: number; mine: number; onRate?: (n: number) => void; title: string }) {
  const filled = mine > 0 ? mine : Math.round(rating);
  return (
    <div className="flex items-center gap-1" data-testid="game-stars">
      <div role={onRate ? 'group' : 'img'} aria-label={onRate ? `Dar estrelas ao jogo ${title}` : `Nota ${rating.toFixed(1)} de 5`} className="flex">
        {[1, 2, 3, 4, 5].map((n) => {
          const img = (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/jornada/j-estrela${n <= filled ? '' : '-off'}.webp`} alt="" draggable={false} className="size-7" />
          );
          return onRate
            ? <button key={n} type="button" onClick={() => onRate(n)} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} aria-pressed={mine === n} data-testid={`game-star-${n}`} className="game-press p-0.5 focus-visible:outline-3 focus-visible:outline-white">{img}</button>
            : <span key={n} className="p-0.5">{img}</span>;
        })}
      </div>
      {ratings > 0 && <span className="text-sm text-white/70">({ratings})</span>}
    </div>
  );
}

/** Ícone do jogo: pelo assunto do título/descrição; sem pista, um dos ícones da lista (sempre o mesmo para o mesmo jogo). */
function gameIcon(g: { id: string; title: string; description: string | null }) {
  const text = `${g.title} ${g.description ?? ''}`;
  return ICONS.find(([re]) => re.test(text))?.[1] ?? POOL[hash(g.id) % POOL.length];
}

export function GameCard({ game, onPlay, onRate, badge, action }: { game: GameItem; onPlay: (g: GameItem) => void; onRate?: (g: GameItem, stars: number) => void; badge?: string; action?: React.ReactNode }) {
  return (
    <article data-testid={`game-card-${game.id}`} className="flex gap-3 rounded-[1.5rem] border-[3px] border-[#7c4dff] bg-gradient-to-b from-[#2b2a82] to-[#1c1b5e] p-3 shadow-[0_0_18px_rgb(124_77_255/0.3)]">
      {game.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={game.coverUrl} alt="" draggable={false} className="h-20 w-28 shrink-0 self-center rounded-2xl object-cover sm:h-24 sm:w-36" />
      ) : gameIcon(game).startsWith('/') ? (
        // ícones desenhados pelo Diógenes (já vêm com a moldura)
        // eslint-disable-next-line @next/next/no-img-element
        <img src={gameIcon(game)} alt="" draggable={false} className="size-20 shrink-0 self-center object-contain sm:size-24" />
      ) : (
        <div aria-hidden="true" className={`grid size-20 shrink-0 text-5xl sm:size-24 sm:text-6xl place-items-center self-center rounded-2xl bg-gradient-to-br text-white/90 shadow-[inset_0_0_0_2px_rgb(255_255_255/0.25)] ${COVERS[hash(game.id) % COVERS.length]}`}>{gameIcon(game)}</div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 border-l-2 border-[#4b43b8] pl-3">
        <h3 className="font-[family-name:var(--font-game-title)] text-xl leading-tight tracking-wide">{game.title}</h3>
        {game.description && <p className="flex-1 text-base leading-snug text-white/80">{game.description}</p>}
        <p className="text-sm text-white/60">{badge ? `${badge} · ` : `Por ${game.authorName}`}{game.externalUrl ? '' : `${badge ? '' : ' · '}jogado ${game.plays}x`}</p>
        {game.externalUrl ? (
          <a href={game.externalUrl} target="_blank" rel="noopener noreferrer" data-testid={`game-play-${game.id}`} aria-label={`${T.play}: ${game.title}`}
            className="game-press block w-full max-w-[16rem] focus-visible:outline-3 focus-visible:outline-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/jornada/j-jogar.webp" alt="" draggable={false} className="w-full" />
          </a>
        ) : (
          <button type="button" onClick={() => onPlay(game)} data-testid={`game-play-${game.id}`} aria-label={`${T.play}: ${game.title}`}
            className="game-press w-full max-w-[16rem] focus-visible:outline-3 focus-visible:outline-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/jornada/j-jogar.webp" alt="" draggable={false} className="w-full" />
          </button>
        )}
        <Stars rating={game.rating ?? 0} ratings={game.ratings ?? 0} mine={game.myStars ?? 0} title={game.title} onRate={onRate ? (n) => onRate(game, n) : undefined} />
        {action}
      </div>
    </article>
  );
}

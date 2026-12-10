'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Card } from '@/components/ui/game';
import { gamesCall, type GameItem, type MyGame, type MySite } from './api';
import { GAMES_TEXT as T } from './copy';
import { GameCard } from './GameCard';
import { GamePlayer } from './GamePlayer';

export function GamesScreen({ onRefresh }: { onRefresh?: () => void } = {}) {
  const [games, setGames] = useState<GameItem[] | null>(null);
  const [mine, setMine] = useState<MyGame[]>([]);
  const [sites, setSites] = useState<MySite[]>([]);
  const [playing, setPlaying] = useState<GameItem | null>(null);
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState<'mine' | 'top' | null>(null);
  const [notice, setNotice] = useState('');
  const rate = useCallback(async (g: GameItem, stars: number) => {
    try {
      const r = await gamesCall(`/api/games/${g.id}/rate`, 'POST', { stars });
      setNotice(r.gave ? `Obrigado! Você ganhou 2 pontos e o dono do jogo ganhou 10.` : 'Sua nota foi atualizada.');
      setTimeout(() => setNotice(''), 4000);
      if (r.gave) onRefresh?.();
      setGames((cur) => cur && cur.map((x) => x.id === g.id ? { ...x, myStars: stars, rating: r.rating, ratings: r.ratings } : x));
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível dar a estrela.'); }
  }, [onRefresh]);
  // Pedido do Diógenes: se o aluno tem jogos, a tela abre mostrando os dele; se não tem, abre em Mais Votados.
  const tab = chosen ?? (mine.length + sites.length > 0 ? 'mine' : 'top');
  const setTab = setChosen;

  const load = useCallback(async () => {
    try {
      const d = await gamesCall('/api/games');
      setGames(d.games); setMine(d.mine); setSites(d.sites ?? []); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar.'); }
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  if (playing) return <GamePlayer game={playing} onBack={() => { setPlaying(null); load(); }} />;

  const total = (list: { plays: number }[]) => list.reduce((n, g) => n + g.plays, 0);

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]" data-testid="games-screen">
    <div className="min-w-0 space-y-4">
      <header className="flex flex-col items-center">
        <h1 className="w-[min(100%,24rem)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jornada/j-faixa.webp" alt={T.title} draggable={false} className="[mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] w-full drop-shadow-[0_0_14px_rgb(124_77_255/0.6)]" />
        </h1>
      </header>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}

      {notice && <div role="status" data-testid="games-notice" className="rounded-game border-2 border-game-primary bg-game-surface p-3 font-semibold">{notice}</div>}

      {!games && <p role="status" className="py-8 text-center text-game-ink-dim">{T.loading}</p>}

      {games && (
        <div role="group" aria-label="Quais jogos" className="grid grid-cols-2 gap-2">
          {([['top', 'Mais Votados'], ['mine', 'Meus Jogos']] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className="game-press relative focus-visible:outline-3 focus-visible:outline-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/jornada/j-aba-${tab === k ? 'on' : 'off'}.webp`} alt="" draggable={false} className="w-full" />
              <span className={`absolute inset-0 grid place-items-center px-3 text-lg font-bold ${tab === k ? 'text-[#3a2300]' : 'text-white [text-shadow:0_2px_0_rgb(10_10_60/0.6)]'}`}>{label}</span>
            </button>
          ))}
        </div>
      )}

      {games && tab === 'mine' && mine.length + sites.length > 0 && (
        <section aria-label={T.mine} data-testid="my-games" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {mine.map((m) => (
            <GameCard key={m.id} game={{ id: m.id, title: m.title, description: m.description, authorName: 'você', plays: m.plays, rating: m.rating, ratings: m.ratings }}
              onPlay={setPlaying} badge="🌎 No ar" />
          ))}
          {sites.map((m) => (
            <a key={m.slug} href={`/${m.slug}`} target="_blank" rel="noopener noreferrer" data-testid="my-site"
              className="flex flex-col overflow-hidden rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] shadow-[0_0_18px_rgb(124_77_255/0.45)]">
              {m.cover
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={m.cover} alt="" loading="lazy" className="h-36 w-full object-cover" />
                : <span aria-hidden="true" className="grid h-36 place-items-center bg-[#1c1b5e] text-5xl">{m.kind === 'APP' ? '📱' : '🌐'}</span>}
              <span className="flex flex-col gap-1 p-3">
                <span className="text-xl font-bold leading-tight">{m.title}</span>
                {m.description && <span className="text-sm text-white/70">{m.description}</span>}
                <span className="mt-1 w-fit rounded-full bg-[#5ee6a8] px-3 py-1 text-sm font-bold text-[#0a3d2a]">{m.kind === 'APP' ? 'Abrir app' : 'Abrir site'}</span>
              </span>
            </a>
          ))}
        </section>
      )}

      {games && tab === 'mine' && mine.length + sites.length === 0 && (
        <section aria-label="Seus jogos" data-testid="my-games-empty" className="rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] px-4 py-8 text-center shadow-[0_0_18px_rgb(124_77_255/0.45)]">
          <p aria-hidden="true" className="text-3xl">🎮 ⭐ 🚀</p>
          <p aria-label="Seus jogos vão ficar aqui!" className="mt-2 flex flex-wrap justify-center gap-x-3 font-[family-name:var(--font-game-title)] text-4xl italic leading-tight tracking-wide [text-shadow:0_3px_0_rgb(10_10_60/0.85)] sm:text-5xl">
            {([['Seus', '#ff6bb5'], ['jogos', '#ffd54a'], ['vão', '#5ee6a8'], ['ficar', '#59c8ff'], ['aqui!', '#c9a2ff']] as const).map(([w, c], i) => (
              <span key={w} aria-hidden="true" style={{ color: c }} className={i % 2 ? 'inline-block -rotate-2' : 'inline-block rotate-2'}>{w}</span>
            ))}
          </p>
          <p aria-hidden="true" className="mt-2 text-3xl">✨ 🏆 ✨</p>
        </section>
      )}

      {games && tab === 'top' && (
        <section aria-label={T.others} className="space-y-3">
          {games.length === 0 && <p className="py-8 text-center text-game-ink-dim">{T.empty}</p>}
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {[...games].sort((x, y) => (y.rating ?? 0) - (x.rating ?? 0) || (y.ratings ?? 0) - (x.ratings ?? 0) || y.plays - x.plays).map((g) => <GameCard key={g.id} game={g} onPlay={setPlaying} onRate={rate} />)}
          </div>
        </section>
      )}

      {games && (
        <p data-testid="games-send-help" className="rounded-[1.5rem] border-2 border-dashed border-[#7c4dff] bg-[#1c1b5e]/60 p-3 text-center text-lg leading-snug">
          <span aria-hidden="true" className="mr-1">🎮</span><strong>{T.send}</strong> {T.sendHelp}
        </p>
      )}

    </div>

    <aside className="hidden space-y-4 xl:block" aria-label="Resumo dos jogos">
      <Card title="Seus jogos">
        <dl className="space-y-1.5 text-base">
          <div className="flex justify-between"><dt className="text-game-ink-dim">No ar com o seu nome</dt><dd className="font-semibold">{mine.length + sites.length}</dd></div>
          <div className="flex justify-between"><dt className="text-game-ink-dim">Vezes que jogaram</dt><dd className="font-semibold">{total(mine)}</dd></div>
        </dl>
      </Card>
      <Card title="Jogos da turma" tone="highlight">
        <p className="font-[family-name:var(--font-game-title)] text-4xl">{games?.length ?? 0}</p>
        <p className="text-game-ink-dim">jogos dos colegas para você jogar{games && games.length > 0 ? ` (${total(games)} partidas no total)` : ''}.</p>
      </Card>
    </aside>
    </div>
  );
}

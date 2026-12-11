import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { canReviewGame } from '@/lib/game-review';
import { gameNavigationRisk } from '@/lib/game-risk';
import { GameReviewActions } from '@/components/common/GameReviewActions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Revisar jogo · Fuctura Kids', robots: { index: false, follow: false } };

const STATUS: Record<string, string> = { PENDING: 'Aguardando revisão', APPROVED: 'Aprovado', REJECTED: 'Rejeitado' };

/** Revisão de um jogo antes de publicar: mostra como ele aparece (título, capa, descrição, endereço) e o jogo rodando. Só direção e professor da turma. */
export default async function ReviewGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const game = session ? await prisma.game.findUnique({ where: { id } }) : null;
  if (!session) return <main className="grid min-h-dvh place-items-center p-6 text-center text-white">Entre no painel para revisar o jogo.</main>;
  if (!game || !(await canReviewGame(session, game))) notFound();

  const cover = game.coverImage ? `/api/games/${game.id}/cover` : null;
  const isPublic = game.status === 'APPROVED' && game.isPublic;
  const navRisk = gameNavigationRisk(game.html);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 px-4 py-6 text-white" data-testid="review-game">
      <p role="note" className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-center text-sm text-amber-100">
        Tela de revisão: só você vê isto. Jogue o jogo inteiro antes de aprovar.
      </p>
      <header className="text-center">
        <p className="font-[family-name:var(--font-game-title)] text-2xl">
          Fuctura <span className="ml-1 inline-block -rotate-3 rounded-xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-2 py-0.5 text-xl text-[#3b2200]">Kids</span>
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-game-title)] text-3xl leading-tight" data-testid="review-title">{game.title}</h1>
        <p className="mt-1 text-white/70">por {game.authorName} · Jogo · {STATUS[game.status]}{game.isPublic ? '' : ' · só do autor'}</p>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" data-testid="review-cover" className="mx-auto mt-3 max-h-56 w-auto max-w-full rounded-2xl border-2 border-white/20 object-cover" />
        ) : (
          <p className="mx-auto mt-3 grid h-28 w-44 place-items-center rounded-2xl border-2 border-dashed border-white/20 text-sm text-white/50" data-testid="review-no-cover">Sem capa</p>
        )}
        {game.description ? <p className="mx-auto mt-3 max-w-xl text-lg text-white/90" data-testid="review-description">{game.description}</p> : <p className="mt-3 text-sm text-white/50">Sem descrição.</p>}
        <p className="mt-3 text-sm text-white/70" data-testid="review-address">
          Endereço: {game.slug ? <>kids.fuctura.com.br/{game.slug}{isPublic ? '' : ' (só funciona depois de aprovado)'}</> : 'ainda não tem endereço próprio'}
        </p>
      </header>
      {navRisk && <p role="note" data-testid="game-nav-risk" className="rounded-xl border border-amber-300/40 px-3 py-2 text-sm text-amber-300">⚠ Este código tem endereço externo ou troca de página (location, meta refresh ou link http). Confira antes de aprovar.</p>}
      {game.externalUrl
        ? <a href={game.externalUrl} target="_blank" rel="noopener noreferrer nofollow" className="mx-auto rounded-full border-2 border-[#fff2b8] bg-[#ffa400] px-8 py-3 font-extrabold text-[#3b2200]">Abrir o jogo ↗</a>
        : <iframe title={game.title} src={`/api/games/${game.id}/play`} sandbox="allow-scripts" className="h-[70dvh] w-full rounded-2xl border-2 border-white/20 bg-black" />}
      {session.role === 'DIRETOR' && <GameReviewActions id={game.id} status={game.status} />}
      {isPublic && game.slug && <p className="text-center text-sm"><a href={`/${game.slug}`} target="_blank" rel="noopener noreferrer" className="underline text-white/80">Ver a página pública ↗</a></p>}
    </main>
  );
}

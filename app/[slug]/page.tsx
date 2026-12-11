import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { publicAuthorName } from '@/lib/slug';
import { OpenInBrowser } from '@/components/common/OpenInBrowser';

export const dynamic = 'force-dynamic';

/** Página pública de um trabalho de aluno: jogo rodando ou cartão com o link do site/app. */
async function load(slug: string) {
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return null;
  const game = await prisma.game.findUnique({ where: { slug }, select: { title: true, description: true, authorName: true, status: true, isPublic: true, externalUrl: true, coverUrl: true } });
  if (game && game.status === 'APPROVED' && game.isPublic && game.externalUrl) return { type: 'project' as const, title: game.title, description: game.description, author: publicAuthorName(game.authorName), kind: 'JOGO', url: game.externalUrl, cover: game.coverUrl };
  if (game && game.status === 'APPROVED' && game.isPublic) return { type: 'game' as const, title: game.title, description: game.description, author: publicAuthorName(game.authorName), cover: game.coverUrl };
  const project = await prisma.project.findUnique({ where: { slug }, select: { title: true, description: true, authorName: true, kind: true, url: true, html: true, coverMime: true } });
  const projectCover = project?.coverMime ? `/api/p/${slug}/cover` : null;
  if (project?.html) return { type: 'site' as const, title: project.title, description: project.description, author: publicAuthorName(project.authorName), cover: projectCover };
  if (project) return { type: 'project' as const, title: project.title, description: project.description, author: publicAuthorName(project.authorName), kind: project.kind, url: project.url, cover: projectCover };
  return null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = await load((await params).slug);
  const title = item ? `${item.title} · Fuctura Kids` : 'Fuctura Kids';
  if (!item) return { title };
  return {
    title, robots: { index: false, follow: false },
    ...(item.cover ? { openGraph: { title, description: item.description ?? undefined, images: [item.cover] }, twitter: { card: 'summary_large_image' as const, images: [item.cover] } } : {}),
  };
}

const KIND: Record<string, string> = { SITE: 'Site', APP: 'App', JOGO: 'Jogo' };

export default async function PublicWorkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await load(slug);
  if (!item) notFound();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 px-4 py-6 text-white" data-testid="public-work">
      <p className="text-center font-[family-name:var(--font-game-title)] text-2xl">
        Fuctura <span className="ml-1 inline-block -rotate-3 rounded-xl border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-2 py-0.5 text-xl text-[#3b2200]">Kids</span>
      </p>
      <header className="text-center">
        <h1 className="font-[family-name:var(--font-game-title)] text-3xl leading-tight">{item.title}</h1>
        <p className="mt-1 text-white/70">por {item.author}{item.type === 'project' ? ` · ${KIND[item.kind] ?? 'Trabalho'}` : item.type === 'site' ? ' · Site' : ' · Jogo'}</p>
        {item.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.cover} alt="" data-testid="public-cover" className="mx-auto mt-3 max-h-56 w-auto max-w-full rounded-2xl border-2 border-white/20 object-cover" />
        )}
        {item.description && <p className="mx-auto mt-3 max-w-xl text-lg text-white/90">{item.description}</p>}
      </header>
      {item.type === 'game' || item.type === 'site' ? (
        <iframe title={item.title} src={`/api/p/${slug}/${item.type === 'site' ? 'site' : 'play'}`} sandbox="allow-scripts" className="h-[70dvh] w-full rounded-2xl border-2 border-white/20 bg-black" />
      ) : (
        <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" data-testid="public-open"
          className="mx-auto mt-2 inline-flex min-h-14 items-center justify-center rounded-full border-2 border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] px-8 text-xl font-extrabold text-[#3b2200] shadow-[0_3px_0_#b36b00]">
          Abrir o {KIND[item.kind]?.toLowerCase() ?? 'trabalho'} ↗
        </a>
      )}
      <OpenInBrowser />
      <p className="mt-auto text-center text-xs text-white/50">Trabalho de um aluno do curso Bíblia 3D · Fuctura Kids</p>
    </main>
  );
}

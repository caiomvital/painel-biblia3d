import { LANDING_ANNOUNCEMENTS, LANDING_CONTACTS, LANDING_PRODUCTS, type LandingItem } from "@/lib/landing-content";

/** Cartão da página de entrada: "Em breve" enquanto o item não estiver publicado; depois vira link. */
function Card({ item }: { item: LandingItem }) {
  const live = !item.soon && item.href;
  const body = (
    <>
      <div className="flex h-24 items-center justify-center overflow-hidden rounded-xl bg-black/25">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <span aria-hidden="true" className={`text-5xl ${item.soon ? "opacity-60 grayscale" : ""}`}>{item.icon}</span>}
      </div>
      <h3 className="mt-3 font-bold text-white">{item.title}</h3>
      <p className="mt-1 text-sm text-slate-300">{item.text}</p>
      {item.price && !item.soon && <p className="mt-2 text-lg font-extrabold text-amber-300">{item.price}</p>}
      {live && <span className="mt-3 inline-block rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-sm font-semibold text-amber-200">Saiba mais →</span>}
    </>
  );
  const cls = "relative block rounded-2xl border border-white/10 bg-white/5 p-4 text-left";
  return (
    <li className="relative" data-testid={`landing-${item.id}`}>
      {live ? <a href={item.href} target="_blank" rel="noopener noreferrer" className={`${cls} transition hover:bg-white/10`}>{body}</a> : <div className={cls}>{body}</div>}
      {item.soon && (
        <span data-testid="landing-em-breve" className="pointer-events-none absolute right-2 top-2 rotate-6 rounded-full border-2 border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-950 shadow">
          Em breve
        </span>
      )}
    </li>
  );
}

function Section({ title, hint, items, cols }: { title: string; hint: string; items: LandingItem[]; cols: string }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div>
        <h2 className="text-xl font-extrabold text-white">{title}</h2>
        <p className="text-sm text-slate-400">{hint}</p>
      </div>
      <ul className={`grid gap-3 ${cols}`}>{items.map((i) => <Card key={i.id} item={i} />)}</ul>
    </section>
  );
}

/** Conteúdo ao lado do login, só em tela grande (computador). */
export function LandingContent() {
  return (
    <div className="hidden space-y-8 lg:block" data-testid="landing-content">
      <Section title="Anúncios" hint="O que está acontecendo na Fuctura" items={LANDING_ANNOUNCEMENTS} cols="grid-cols-2" />
      <Section title="Produtos" hint="Leve a Fuctura Kids com você" items={LANDING_PRODUCTS} cols="grid-cols-3" />
      <Section title="Entrar em contato" hint="Fale com a equipe" items={LANDING_CONTACTS} cols="grid-cols-2" />
    </div>
  );
}

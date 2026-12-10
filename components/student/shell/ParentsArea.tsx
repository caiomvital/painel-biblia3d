'use client';

import React, { useEffect, useState } from 'react';
import { BackArrow } from '@/components/ui/game/BackArrow';
import { Faixa } from './Faixa';
import { kidsCall } from '../kids-api';

type Notice = { id: string; title: string; items: string[]; createdAt: string };
type Area = { evaluation: { items: string[]; updatedAt: string } | null; notices: Notice[] };

const card = 'rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#2a2170] to-[#1d1654] p-3 shadow-[0_0_18px_rgb(124_77_255/0.45)]';
// Título simples (sem borda, fundo nem sombra): não pode parecer botão, porque não é clicável.
const band = 'border-b border-white/20 pb-2 text-left font-[family-name:var(--font-game-title)] text-xl italic leading-tight text-[#ffd54a]';

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 space-y-1.5 px-1">
      {items.map((t, j) => (
        <li key={j} className="flex items-start gap-2 text-base font-normal leading-snug">
          <span aria-hidden="true" className="mt-[0.45rem] size-2.5 shrink-0 rounded-full bg-[#ffd54a] shadow-[0_0_6px_#ffd54a]" />{t}
        </li>
      ))}
    </ul>
  );
}

/** Área dos pais: a avaliação do aluno fixada no topo e os avisos mais recentes da turma e da escola. */
export function ParentsAreaScreen({ onBack, onGained }: { onBack: () => void; onGained?: () => void }) {
  const [data, setData] = useState<Area | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const t = setTimeout(async () => {
      try { setData(await kidsCall('/api/kids/parents')); }
      catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível carregar.'); }
      // os pais ganham pontos para o aluno: na 1ª vez e, depois, a cada meia hora (o servidor decide)
      fetch('/api/kids/parents-view', { method: 'POST' }).then((r) => r.json()).then((r) => { if (r?.awarded) onGained?.(); }).catch(() => {});
    }, 0);
    return () => clearTimeout(t);
    // só ao abrir a tela: o aviso de pontos não deve repetir o pedido quando o painel recarrega
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4" data-testid="parents-area-screen">
      <BackArrow onClick={onBack} />
      <Faixa>Avisos</Faixa>
      {error && <div role="alert" className="rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</div>}
      {!data && !error && <p role="status" className="py-8 text-center text-game-ink-dim">Carregando…</p>}
      {data && (
        <>
          <section aria-label="Avaliação do aluno" className={card} data-testid="parents-evaluation">
            <h2 className={band}>Avaliação do aluno</h2>
            {data.evaluation
              ? <Bullets items={data.evaluation.items} />
              : <p className="px-2 py-3 text-center text-game-ink-dim">O professor ainda não escreveu a avaliação.</p>}
          </section>
          {data.notices.length === 0 && <p className="py-4 text-center text-game-ink-dim">Nenhum aviso por enquanto.</p>}
          {data.notices.map((n) => (
            <section key={n.id} aria-label={n.title} className={card} data-testid="parents-notice">
              <h2 className={band}>{n.title}</h2>
              <Bullets items={n.items} />
            </section>
          ))}
        </>
      )}
    </div>
  );
}

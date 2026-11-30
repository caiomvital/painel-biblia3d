'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Button, ItemIcon, LiveMascot, RewardSummary, StarIcon, useGameSound } from '@/components/ui/game';
import { kidsCall } from '../kids-api';

export type OpenedChest = {
  item: { code: string; name: string; slot: string; rarity: string; rarityLabel: string };
  isNew: boolean;
  duplicateCoins: number;
};

/** Desenho próprio do baú (SVG), no estilo do Diógenes: tampa redonda brilhante, faixas douradas e fechadura. A tampa abre; com movimento reduzido só troca de estado. */
export function ChestArt({ open, shaking, reduce, width = '13rem', height = '11.4rem' }: { open: boolean; shaking: boolean; reduce: boolean; width?: string; height?: string }) {
  return (
    <motion.svg
      viewBox="0 0 160 140" width={width} height={height} aria-hidden="true" focusable="false"
      animate={reduce || !shaking ? { rotate: 0, x: 0 } : { rotate: [0, -5, 5, -6, 6, -3, 3, 0], x: [0, -4, 4, -4, 4, -2, 2, 0] }}
      transition={{ duration: 0.9 }}
    >
      <defs>
        <linearGradient id="cb-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9721f" /><stop offset="1" stopColor="#8f3f12" /></linearGradient>
        <linearGradient id="cb-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0912f" /><stop offset="1" stopColor="#c0601a" /></linearGradient>
        <linearGradient id="cb-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe36b" /><stop offset="1" stopColor="#f5a912" /></linearGradient>
      </defs>
      <ellipse cx="80" cy="130" rx="62" ry="8" fill="#a259ff" opacity="0.45" />
      {open && <circle cx="80" cy="62" r="52" fill="#ffd23f" opacity="0.4" />}
      <rect x="18" y="66" width="124" height="58" rx="14" fill="url(#cb-body)" stroke="#2a1160" strokeWidth="5" />
      <rect x="18" y="92" width="124" height="12" fill="url(#cb-gold)" stroke="#2a1160" strokeWidth="2.5" />
      <rect x="18" y="66" width="124" height="12" fill="url(#cb-gold)" stroke="#2a1160" strokeWidth="2.5" />
      <g style={{ transformOrigin: '18px 66px', transform: open ? 'rotate(-62deg)' : 'rotate(0deg)', transition: reduce ? 'none' : 'transform 0.45s cubic-bezier(.3,1.6,.5,1)' }}>
        <path d="M18 66C18 30 46 12 80 12s62 18 62 54Z" fill="url(#cb-lid)" stroke="#2a1160" strokeWidth="5" strokeLinejoin="round" />
        <path d="M34 54C38 38 54 26 72 24" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      </g>
      <rect x="64" y="72" width="32" height="36" rx="9" fill="url(#cb-gold)" stroke="#2a1160" strokeWidth="4.5" />
      <circle cx="80" cy="86" r="5" fill="#2a1160" />
      <path d="M77.5 88h5l1.5 13h-8Z" fill="#2a1160" />
    </motion.svg>
  );
}

/** Abertura do baú em tela cheia: toca, o servidor sorteia, a tampa abre, e o resultado sai na Tela de Resultado. */
export function ChestOpening({ chestId, label, onClose }: { chestId: string; label: string; onClose: (opened: boolean) => void }) {
  const reduce = useReducedMotion() ?? false;
  const { play } = useGameSound();
  const [phase, setPhase] = useState<'ready' | 'opening' | 'result'>('ready');
  const [result, setResult] = useState<OpenedChest | null>(null);
  const [error, setError] = useState('');
  const btn = useRef<HTMLButtonElement>(null);
  const openedRef = useRef(false);

  useEffect(() => { btn.current?.focus(); }, []);

  const open = async () => {
    if (phase !== 'ready') return;
    setPhase('opening'); setError(''); play('tap');
    try {
      // o resultado vem do servidor; a animação só espera ele (mínimo de suspense)
      const [r] = await Promise.all([
        kidsCall('/api/kids/chests', 'POST', { chestId }) as Promise<OpenedChest>,
        new Promise((res) => setTimeout(res, reduce ? 0 : 1100)),
      ]);
      openedRef.current = true;
      setResult(r); play('success');
      setTimeout(() => setPhase('result'), reduce ? 0 : 650);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível abrir o baú.');
      setPhase('ready');
    }
  };

  if (phase === 'result' && result) {
    const dup = !result.isNew;
    return (
      <RewardSummary
        title={dup ? 'ITEM REPETIDO' : 'NOVO ITEM!'}
        subtitle={`${result.item.name} · ${result.item.rarityLabel}`}
        items={[
          { label: result.item.name, icon: <ItemIcon code={result.item.code} size={2.2} />, value: 0, unit: 'item' },
          ...(dup ? [{ label: 'Bônus por item repetido', icon: <StarIcon />, value: result.duplicateCoins, unit: 'coins' as const }] : []),
        ]}
        totalCoins={result.duplicateCoins}
        hideTotal={!dup}
        onContinue={() => onClose(true)}
      />
    );
  }

  const opening = phase === 'opening' || phase === 'result';
  const isOpen = phase === 'result' || (phase === 'opening' && !!result);
  const shaking = phase === 'opening' && !result;
  return (
    <div role="dialog" aria-modal="true" aria-label="Abrir baú" data-testid="chest-opening"
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_50%_55%,#5a2bb8_0%,#2c2a9a_45%,#15145e_100%)] px-4 py-8 text-center font-[family-name:var(--font-game-body)] text-game-ink">
      <p className="font-[family-name:var(--font-game-title)] text-3xl tracking-wide [text-shadow:0_3px_0_rgb(20_10_80/0.7),0_0_18px_rgb(255_255_255/0.35)]">{label}</p>
      {/* o robô flutua em cima do baú; o baú também flutua e brilha */}
      <motion.div animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} className="-mb-6 z-10">
        <LiveMascot bare size={5} cheering={opening && !reduce} />
      </motion.div>
      <motion.button ref={btn} type="button" aria-label="Abrir baú" disabled={phase !== 'ready'} onClick={open}
        animate={reduce || phase !== 'ready' ? undefined : { y: [0, -12, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
        className="relative rounded-full focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-default">
        <span aria-hidden="true" className="pointer-events-none absolute inset-[-18%] rounded-full bg-[radial-gradient(circle,rgb(255_210_63/0.55)_0%,rgb(255_160_40/0.2)_45%,transparent_70%)]" />
        <span className="relative block"><ChestArt open={isOpen} shaking={shaking} reduce={reduce} width="min(78vw,19rem)" height="min(68vw,16.6rem)" /></span>
      </motion.button>
      {phase === 'opening' ? <p role="status" className="text-2xl font-bold">Abrindo…</p> : (
        <p aria-hidden="true" className={`font-[family-name:var(--font-game-title)] text-3xl tracking-wide text-white [text-shadow:0_0_14px_rgb(255_210_63/0.9),0_3px_0_rgb(20_10_80/0.7)] ${reduce ? '' : 'game-glow-text'}`}>Clica e abre o baú</p>
      )}
      {error && <p role="alert" className="max-w-xs rounded-game border-2 border-game-danger bg-game-surface p-3 font-semibold">{error}</p>}
      {phase === 'ready' && <Button variant="ghost" onClick={() => onClose(openedRef.current)}>Agora não</Button>}
    </div>
  );
}

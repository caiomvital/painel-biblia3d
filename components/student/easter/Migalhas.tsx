'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameSound } from '@/components/ui/game';
import type { KidsHomeData } from '../kids-api';
import type { View } from '../shell/views';
import {
  KONAMI, MIGALHA_EVENT, bibleFact, binaryLetter, createSequenceMatcher, createTapCounter, dailyGreeting,
  hasMagicWord, isBirthday, isLessonToday, localDay, type MigalhaKind,
} from '@/lib/migalhas';
import { JerichoWalls } from './JerichoWalls';
import './migalhas.css';

type Fx = 'stars' | 'confetti' | 'balloons' | 'sparks';
type Piece = { id: number; fx: Fx; emoji: string; left: number; delay: number; dur: number; dx: number; dy: number; size: number };

const EMOJIS: Record<Fx, string[]> = {
  stars: ['⭐', '✨', '🌟'], confetti: ['🎉', '🎊', '✨'], balloons: ['🎈'], sparks: ['⚡', '✨'],
};

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const read = (store: 'sessionStorage' | 'localStorage', key: string) => { try { return window[store].getItem(key); } catch { return null; } };
const write = (store: 'sessionStorage' | 'localStorage', key: string, value: string) => { try { window[store].setItem(key, value); } catch { /* sem armazenamento: vale só nesta visita */ } };
const flash = (el: Element | null, cls: string, ms: number) => { if (!el) return; el.classList.add(cls); window.setTimeout(() => el.classList.remove(cls), ms); };

/**
 * Migalhinhas do painel do aluno: surpresas pequenas (só diversão, nunca mexem em pontos).
 * Toques no Lofi, segurar o dedo, palavras mágicas, moeda, avisos do dia, Konami e outras.
 * Vive em uma camada só, com ouvintes no documento, para não espalhar código pelas telas.
 */
export function Migalhas({ home, view }: { home: KidsHomeData | null; view: View }) {
  const { play } = useGameSound();
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [walls, setWalls] = useState(false);
  const [retro, setRetro] = useState(false);
  const queue = useRef<string[]>([]);
  const showing = useRef(false);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1);
  const toastTimer = useRef<number | null>(null);

  const later = useCallback((fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); }, []);
  useEffect(() => () => { timers.current.forEach((t) => clearTimeout(t)); if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // avisos aparecem um de cada vez, 5 segundos cada
  const pumpRef = useRef<() => void>(() => {});
  const pump = useCallback(() => {
    if (showing.current) return;
    const text = queue.current.shift();
    if (!text) { setToast(null); return; }
    showing.current = true;
    setToast({ id: nextId.current++, text });
    toastTimer.current = window.setTimeout(() => { showing.current = false; pumpRef.current(); }, 5000);
  }, []);
  useEffect(() => { pumpRef.current = pump; }, [pump]);
  const say = useCallback((text: string) => { queue.current.push(text); pump(); }, [pump]);
  // reações ao toque (bip, carregar, trombeta) trocam o aviso na hora, em vez de entrar na fila
  const sayNow = useCallback((text: string) => {
    queue.current = []; showing.current = false;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    queue.current.push(text); pump();
  }, [pump]);

  const burst = useCallback((fx: Fx, count = 26) => {
    if (reduced()) return;
    const id = nextId.current++;
    const list = EMOJIS[fx];
    setPieces(Array.from({ length: count }, (_, i) => ({
      id: id * 100 + i, fx, emoji: list[i % list.length], left: Math.random() * 96, delay: Math.random() * 0.8,
      dur: 2.2 + Math.random() * 1.6, dx: (Math.random() - 0.5) * 300, dy: (Math.random() - 0.5) * 300, size: 1.3 + Math.random() * 1.2,
    })));
    later(() => setPieces([]), 4600);
  }, [later]);

  // ---------- toques e cliques no documento
  useEffect(() => {
    const lofiTaps = createTapCounter(3, 1500);
    const coinTaps = createTapCounter(5, 1500);
    let holdTimer: number | null = null;
    let holdEl: Element | null = null;
    let holdFired = false; // o toque que termina um "segurar" não conta como toque no Lofi
    const endHold = () => { if (holdTimer) clearTimeout(holdTimer); holdTimer = null; holdEl?.classList.remove('b3d-charge'); holdEl = null; };

    function onClick(e: Event) {
      const t = e.target as Element | null;
      const lofi = t?.closest?.('[data-easter="lofi"]') ?? null;
      if (lofi && holdFired) { holdFired = false; return; }
      if (lofi && lofiTaps()) {
        flash(lofi, 'b3d-bip', 700);
        play('bip');
        sayNow(new Date().getHours() < 6 ? '🥱 Zzz… ainda é muito cedo! Mas bom dia mesmo assim!' : '🤖 Bip! Oi, eu sou o Lofi!');
      }
      const coin = t?.closest?.('[data-easter="coin"]') ?? null;
      if (coin && coinTaps()) { flash(coin, 'b3d-spin', 1000); play('coin'); burst('sparks', 14); }
    }
    function onDown(e: Event) {
      const t = e.target as Element | null;
      const lofi = t?.closest?.('[data-easter="lofi"]') ?? null;
      if (lofi) {
        endHold(); holdEl = lofi; lofi.classList.add('b3d-charge');
        holdTimer = window.setTimeout(() => { endHold(); holdFired = true; burst('sparks', 18); play('coin'); sayNow('⚡ Lofi carregado! Bzzzt!'); }, 1300);
        return;
      }
      const auction = t?.closest?.('[data-easter="auction"]') ?? null;
      if (auction && !t?.closest?.('button, input, a, [role="button"]')) {
        endHold(); holdTimer = window.setTimeout(() => { holdTimer = null; play('trombeta'); sayNow('🎺 Tarará! A trombeta de Jericó!'); }, 1000);
      }
    }
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('pointerup', endHold);
    document.addEventListener('pointercancel', endHold);
    document.addEventListener('pointerleave', endHold);
    return () => {
      document.removeEventListener('click', onClick); document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('pointerup', endHold); document.removeEventListener('pointercancel', endHold);
      document.removeEventListener('pointerleave', endHold); endHold();
    };
  }, [play, sayNow, burst]);

  // ---------- palavras mágicas e binário (campos de texto; senha nunca é lida)
  useEffect(() => {
    const armed = new WeakSet<Element>();
    function onInput(e: Event) {
      const el = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return;
      const type = (el as HTMLInputElement).type;
      if (el.tagName === 'INPUT' && type !== 'text' && type !== 'search') return;
      const value = el.value ?? '';
      if (hasMagicWord(value)) {
        if (!armed.has(el)) { armed.add(el); burst('stars'); play('success'); }
      } else armed.delete(el);
      const letter = binaryLetter(value);
      if (letter) sayNow(`💻 ${value.trim()} em binário é a letra ${letter.toUpperCase()}!`);
    }
    document.addEventListener('input', onInput);
    return () => document.removeEventListener('input', onInput);
  }, [burst, play, sayNow]);

  // ---------- Konami (computador): ↑↑↓↓←→←→ B A
  useEffect(() => {
    const press = createSequenceMatcher(KONAMI);
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (press(e.key)) { setRetro(true); play('retro'); later(() => setRetro(false), 10_000); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [play, later]);

  // ---------- avisos de outros componentes (Desafio)
  useEffect(() => {
    function onMigalha(e: Event) {
      const kind = (e as CustomEvent<{ kind: MigalhaKind }>).detail?.kind;
      if (kind === 'erros') sayNow('💪 Até Josué precisou de 7 voltas! Continue, você consegue!');
      if (kind === 'perfeito') setWalls(true);
    }
    window.addEventListener(MIGALHA_EVENT, onMigalha);
    return () => window.removeEventListener(MIGALHA_EVENT, onMigalha);
  }, [sayNow]);

  // ---------- surpresas do dia, ao abrir a tela inicial (uma vez por dia ou por visita)
  const welcomed = useRef(false);
  useEffect(() => {
    if (!home || view !== 'home' || welcomed.current) return;
    welcomed.current = true;
    const now = new Date();
    const today = localDay(now);
    if (isBirthday(home.birthDate, now) && read('localStorage', 'b3d:mig:aniv') !== today) {
      write('localStorage', 'b3d:mig:aniv', today); say(`🎂 Parabéns, ${home.firstName}! Hoje o dia é seu!`); burst('balloons', 22);
    }
    if (read('localStorage', 'b3d:mig:bomdia') !== today) { write('localStorage', 'b3d:mig:bomdia', today); say(`🤖 ${dailyGreeting(home.firstName, now)}`); }
    if (isLessonToday(home.lesson?.day, now) && read('localStorage', 'b3d:mig:aula') !== today) {
      write('localStorage', 'b3d:mig:aula', today); say('📚 Hoje é dia de aula! Bora aprender!'); later(() => burst('confetti'), 600);
    }
    if (home.points === 777 && read('sessionStorage', 'b3d:mig:777') !== '1') { write('sessionStorage', 'b3d:mig:777', '1'); say('🍀 777 pontos! Sete trombetas, sete voltas: um número e tanto!'); }
    const fact = bibleFact(home.firstName);
    if (fact && read('sessionStorage', 'b3d:mig:nome') !== '1') { write('sessionStorage', 'b3d:mig:nome', '1'); say(`📖 ${fact}`); }
  }, [home, view, say, burst, later]);

  return (
    <>
      {toast && (
        <div key={toast.id} role="status" aria-live="polite" data-testid="migalha-toast"
          className="b3d-toast fixed bottom-24 left-1/2 z-[70] w-[min(92vw,26rem)] -translate-x-1/2 rounded-game border-2 border-game-primary bg-game-surface px-4 py-3 text-center text-base font-semibold text-game-ink shadow-lg">
          {toast.text}
        </div>
      )}
      {pieces.length > 0 && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" data-testid="migalha-fx">
          {pieces.map((p) => p.fx === 'sparks' ? (
            <span key={p.id} className="absolute left-1/2 top-[35%]" style={{ fontSize: `${p.size}rem`, animation: `b3d-fly ${p.dur / 2}s ${p.delay / 2}s ease-out both`, ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px` }}>{p.emoji}</span>
          ) : (
            <span key={p.id} className="absolute top-0" style={{ left: `${p.left}%`, fontSize: `${p.size}rem`, animation: `${p.fx === 'balloons' ? 'b3d-rise' : 'b3d-fall'} ${p.dur + 1}s ${p.delay}s linear both`, ['--dx' as string]: `${p.dx / 3}px` }}>{p.emoji}</span>
          ))}
        </div>
      )}
      {walls && <JerichoWalls onDone={() => setWalls(false)} title="Nota máxima!" text="Acertou todas! Até os muros de Jericó cairiam com você!" ms={4500} />}
      {retro && (
        <div aria-hidden="true" data-testid="migalha-retro" className="pointer-events-none fixed inset-0 z-[90] [backdrop-filter:contrast(1.35)_saturate(1.8)]"
          style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0 2px, transparent 2px 4px)' }}>
          <p className="mx-auto mt-3 w-fit rounded bg-black/80 px-3 py-1 font-mono text-sm font-bold tracking-widest text-[#39ff14]">👾 MODO RETRÔ 8 BITS</p>
        </div>
      )}
    </>
  );
}

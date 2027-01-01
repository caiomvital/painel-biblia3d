'use client';
/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useRef } from 'react';
import { Button, Mascot, SoundOffIcon, SoundOnIcon, useGameSound } from '@/components/ui/game';
import { useUserPreferences } from '@/components/layout/UserPreferences';
import { textSizes } from '@/lib/panel-preferences';
import { setDaviGuide, useDaviGuide } from '../guide/useDaviGuide';
import { TUTOR_NAME, setTutor, useTutor } from '../guide/useTutor';
import { useAvatar } from '../avatar';
import { AvatarFace } from '../AvatarFace';
import type { KidsHomeData } from '../kids-api';
import type { View } from './views';

const ord = (n: number) => `${n}º`;
const SIZE_LABEL: Record<(typeof textSizes)[number], string> = { normal: 'Normal', large: 'Grande', larger: 'Enorme' };

/** Botão comprido azul do Diógenes: ícone à esquerda, texto no meio. */
function Pill({ children, icon, onClick, testId, ...rest }: { children: React.ReactNode; icon?: React.ReactNode; onClick: () => void; testId?: string; 'aria-pressed'?: boolean }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} {...rest}
      className="game-press relative flex min-h-14 w-full items-center justify-center bg-[length:100%_100%] bg-no-repeat px-14 text-lg font-bold text-white [background-image:url(/ui/cfg-botao-v1.webp)] [text-shadow:0_2px_0_rgb(10_10_60/0.6)] focus-visible:outline-3 focus-visible:outline-white">
      {icon && <span className="absolute left-5 grid w-12 place-items-center">{icon}</span>}
      {children}
    </button>
  );
}

/** Quadradinho roxo com a arte pronta (o texto já vem desenhado). */
function Tile({ art, label, onClick, testId, badge }: { art: string; label: string; onClick: () => void; testId: string; badge?: number }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} aria-label={label} className="game-press relative focus-visible:outline-3 focus-visible:outline-white">
      <img src={art} alt="" draggable={false} className="w-full" />
      {badge ? <span className="absolute right-1 top-1 min-w-5 rounded-full bg-game-danger px-1 text-xs font-bold leading-5 text-white">{badge > 9 ? '9+' : badge}</span> : null}
    </button>
  );
}

/** Menu de três pontinhos: os dados do aluno e os atalhos que saíram da tela inicial. */
export function MyDataSheet({ home, unread, onGo, onOpenNotices, onOpenAccount, onLogout, onClose }: {
  home: KidsHomeData; unread: number; onGo: (v: View) => void; onOpenNotices: () => void; onOpenAccount: () => void; onLogout?: () => void; onClose: () => void;
}) {
  const { enabled, toggle } = useGameSound();
  const { preferences, ready, saving, save } = useUserPreferences();
  const daviOn = useDaviGuide();
  const tutor = useTutor();
  const avatar = useAvatar();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  const go = (v: View) => { onClose(); onGo(v); };
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-baseline justify-between gap-3 border-b border-game-line py-2 last:border-0"><dt className="text-game-ink-dim">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>
  );
  return (
    <dialog ref={ref} aria-label="Menu" onCancel={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} data-testid="my-data-sheet"
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-[1.75rem] border-2 border-[#8d5cf0] bg-gradient-to-b from-[#1d1a6b] to-[#0f1245] p-0 text-game-ink shadow-[0_0_24px_rgb(124_77_255/0.55)] backdrop:bg-black/70">
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-game-title)] text-2xl tracking-wide">Menu</h2>
          <button type="button" onClick={onClose} autoFocus aria-label="Fechar" className="game-press grid size-10 place-items-center rounded-full border-2 border-[#4f7bff] bg-[#14215f] text-xl font-bold focus-visible:outline-3 focus-visible:outline-white">✕</button>
        </div>
        <div className="space-y-2.5">
          <Pill onClick={() => go('profile')} testId="sheet-profile" icon={<span className="block size-11 overflow-hidden rounded-full"><AvatarFace kind={avatar} /></span>}>Perfil</Pill>
          <Pill onClick={() => go('learned')} testId="sheet-cronograma" icon={<span aria-hidden="true" className="text-3xl">🗓️</span>}>Cronograma</Pill>
          <Pill onClick={() => go('tasks')} testId="sheet-tasks" icon={<span aria-hidden="true" className="text-3xl">📝</span>}>Tarefas</Pill>
          <div className="grid grid-cols-3 gap-2">
            <Tile art="/ui/cfg-eventos-v1.webp" label="Eventos" onClick={() => go('events')} testId="sheet-events" />
            <Tile art="/ui/cfg-ranking-v1.webp" label="Ranking" onClick={() => go('ranking')} testId="sheet-ranking" />
            <Tile art="/ui/cfg-avisos-v1.webp" label="Avisos" onClick={() => { onClose(); onOpenNotices(); }} testId="sheet-notices" badge={unread} />
          </div>
          <Pill onClick={() => go('parents')} testId="sheet-parents" icon={<span aria-hidden="true" className="text-3xl">👪</span>}>Área dos pais</Pill>
        </div>
        {/* Tudo o que é configuração fica aqui, nos três pontinhos. */}
        <section aria-label="Ajustes" className="mt-4 space-y-2.5 border-t-2 border-[#4f3bd0] pt-4" data-testid="sheet-settings">
          <Pill aria-pressed={enabled} onClick={toggle} icon={enabled ? <SoundOnIcon /> : <SoundOffIcon />}>{enabled ? 'Som ligado' : 'Som desligado'}</Pill>
          <div role="group" aria-label="Tamanho do texto">
            <p className="mb-1.5 font-bold">Tamanho do texto</p>
            <div className="grid grid-cols-3 gap-2">
              {textSizes.map((size) => (
                <button key={size} type="button" aria-pressed={preferences.textSize === size}
                  disabled={!ready || saving} onClick={() => void save({ ...preferences, textSize: size }).catch(() => undefined)}
                  className={`game-press min-h-11 rounded-full border-2 px-2 font-bold focus-visible:outline-3 focus-visible:outline-white disabled:opacity-60 ${preferences.textSize === size ? 'border-[#fff2b8] bg-gradient-to-b from-[#ffd54a] to-[#ffa400] text-[#3b2200] shadow-[0_3px_0_#b36b00]' : 'border-[#4f7bff] bg-[#14215f] text-white'}`}>
                  {SIZE_LABEL[size]}
                </button>
              ))}
            </div>
          </div>
          <Pill aria-pressed={daviOn} onClick={() => setDaviGuide(!daviOn)} testId="profile-davi" icon={<img src={tutor === 'ester' ? '/ui/cfg-ester-v2.webp' : '/ui/cfg-davi-v3.webp'} alt="" draggable={false} className={`size-11 ${daviOn ? '' : 'opacity-50 grayscale'}`} />}>{daviOn ? `${TUTOR_NAME[tutor]} ligado` : `${TUTOR_NAME[tutor]} desligado`}</Pill>
          <Pill onClick={() => setTutor(tutor === 'davi' ? 'ester' : 'davi')} testId="profile-tutor" icon={<img src={tutor === 'davi' ? '/ui/cfg-ester-v2.webp' : '/ui/cfg-davi-v3.webp'} alt="" draggable={false} className="size-11" />}>Trocar para {tutor === 'davi' ? TUTOR_NAME.ester : TUTOR_NAME.davi}</Pill>
          <Pill onClick={() => go('themes')} testId="profile-themes" icon={<img src="/ui/cfg-tema-v1.webp" alt="" draggable={false} className="h-9 w-auto" />}>Escolher tema</Pill>
          <Pill onClick={() => { onClose(); onOpenAccount(); }} icon={<span aria-hidden="true" className="text-3xl">🪪</span>}>Minha conta</Pill>
        </section>
        <h3 className="mt-4 border-t-2 border-game-line pt-3 font-[family-name:var(--font-game-title)] text-xl tracking-wide">Meus dados</h3>
        <dl>
          {row('Nome', home.firstName)}
          {row('Turma', home.className ?? 'Sem turma')}
          {row('Nível', home.level)}
          {row('Pontos', home.points)}
          {row('Fichas', home.coins.available)}
          {row('Na turma', home.rankTurma ? `${ord(home.rankTurma.position)} de ${home.rankTurma.total}` : '—')}
          {row('Na escola', `${ord(home.rankAcademia.position)} de ${home.rankAcademia.total}`)}
          {home.guardianName && row('Responsável', home.guardianName)}
        </dl>
        {onLogout && <div className="sticky bottom-0 -mx-4 mt-4 border-t-2 border-[#4f3bd0] bg-[#0f1245] px-4 py-3"><Button variant="primary" className="w-full" onClick={() => { onClose(); onLogout(); }} data-testid="sheet-logout">Sair</Button></div>}
      </div>
    </dialog>
  );
}

'use client';

import { useSyncExternalStore } from 'react';

export type TutorKind = 'davi' | 'ester';
const KEY = 'b3d-tutor';
const EVENT = 'b3d-tutor-change';

/** Quem é o tutor: Davi ou Ester (mesma função: dicas e incentivo nos desafios). A escolha fica só neste aparelho. */
function read(): TutorKind {
  try { return window.localStorage.getItem(KEY) === 'ester' ? 'ester' : 'davi'; } catch { return 'davi'; }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); };
}

export function setTutor(kind: TutorKind) {
  try { window.localStorage.setItem(KEY, kind); } catch { /* sem armazenamento: vale só até recarregar */ }
  window.dispatchEvent(new Event(EVENT));
}

export function useTutor(): TutorKind {
  return useSyncExternalStore(subscribe, read, () => 'davi');
}

export const TUTOR_NAME: Record<TutorKind, string> = { davi: 'Davi', ester: 'Ester' };

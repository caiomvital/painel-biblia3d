import { useSyncExternalStore } from 'react';

export type AvatarKind = 'lofi' | 'menina' | 'menino';
const KEY = 'b3d:avatar';
const listeners = new Set<() => void>();

function read(): AvatarKind {
  try { const v = localStorage.getItem(KEY); return v === 'menina' || v === 'menino' ? v : 'lofi'; } catch { return 'lofi'; }
}
/** O avatar do cabeçalho: escolhido pelo aluno no Perfil e guardado neste aparelho. */
export function useAvatar(): AvatarKind {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, read, () => 'lofi');
}
/** Já escolheu o avatar neste aparelho? (No servidor responde "sim", para a tela de escolha só aparecer no navegador.) */
export function useAvatarChosen(): boolean {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    () => { try { return localStorage.getItem(KEY) !== null; } catch { return true; } }, () => true);
}
export function setAvatar(kind: AvatarKind) {
  try { localStorage.setItem(KEY, kind); } catch { /* sem armazenamento: vale só nesta tela */ }
  listeners.forEach((l) => l());
}

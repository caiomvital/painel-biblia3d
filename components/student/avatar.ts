import { useSyncExternalStore } from 'react';

export type AvatarKind = 'lofi' | 'menina' | 'menino' | 'davi' | 'davi-rei' | 'lofi-dourado';
const KEY = 'b3d:avatar';
const listeners = new Set<() => void>();
const valid = (v: unknown): v is AvatarKind => v === 'lofi' || v === 'menina' || v === 'menino' || v === 'davi' || v === 'davi-rei' || v === 'lofi-dourado';

let current: AvatarKind | null = null;
function read(): AvatarKind {
  if (current) return current;
  // Cópia deste aparelho, só para o topo não piscar antes de a tela inicial chegar; o valor certo vem do banco (syncAvatar).
  try { const v = localStorage.getItem(KEY); if (valid(v)) return v; } catch { /* sem armazenamento */ }
  return 'lofi';
}
function emit() { listeners.forEach((l) => l()); }

/** O avatar do cabeçalho: escolhido pelo aluno, guardado no banco (vale em qualquer aparelho). */
export function useAvatar(): AvatarKind {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, read, () => 'lofi');
}

/** Chamado quando a tela inicial chega: o que está no banco manda (sem escolha ainda = Lofi). */
export function syncAvatar(server: AvatarKind | null) {
  current = server ?? 'lofi';
  try { if (server) localStorage.setItem(KEY, server); else localStorage.removeItem(KEY); } catch { /* ignora */ }
  emit();
}

/** Guarda a escolha no banco e já mostra no topo. Devolve se o banco aceitou. */
export async function setAvatar(kind: AvatarKind): Promise<boolean> {
  current = kind;
  try { localStorage.setItem(KEY, kind); } catch { /* vale só nesta tela */ }
  emit();
  try {
    const res = await fetch('/api/kids/avatar', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ avatar: kind }) });
    return res.ok;
  } catch { return false; }
}

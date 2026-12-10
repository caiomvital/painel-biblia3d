export type Rank = { position: number; total: number };
import { readJson } from "@/lib/read-json";
export type QuizSummary = { available: boolean; completedToday: boolean; scoreToday: number | null };
export type KidsHomeData = {
  firstName: string;
  /** Visual equipado do Lofi (códigos do catálogo). */
  mascotLook: import('@/lib/mascot-look').MascotLook;
  /** Carinha do topo escolhida pelo aluno; null = ainda não escolheu. */
  avatar: 'menina' | 'menino' | 'lofi' | 'davi' | 'davi-rei' | 'lofi-dourado' | null;
  /** Itens de personalização já comprados (`avatar:davi-rei`, `theme:floresta`…). */
  unlocked: string[];
  points: number;
  level: number;
  coins: { balance: number; reserved: number; available: number };
  profileCompleted: boolean;
  guardianName: string | null;
  birthDate: string | null;
  className: string | null;
  prize: { title: string; description: string | null; pointsGoal: number } | null;
  rankTurma: Rank | null;
  rankAcademia: Rank;
  quiz: QuizSummary;
  weekly: QuizSummary;
  lesson: { reportId: string; day: string; title: string | null; topics: string[]; done: boolean; checked: number[]; pointsAwarded: number } | null;
  rating: { teacherName: string; done: boolean; score: number | null } | null;
  googleReviewUrl: string | null;
};

/** Chamada JSON às APIs /api/kids/*. Lança Error com a mensagem do servidor. */
export async function kidsCall(url: string, method?: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await readJson(res);
  if (!res.ok) throw new Error(json.error || 'Algo deu errado. Tente de novo.');
  return json;
}

// Resumo do tempo de uso do painel por aluno (só leitura, para professor e direção).
// Os segundos vêm de StudentDailyUsage (ping do navegador; ver lib/usage-limit.ts). Só conta tempo com a tela ativa.
import { DAILY_LIMIT_SECONDS } from '@/lib/usage-limit';

/** Menos que isso no dia é só um clique rápido, não conta como "dia de uso". */
export const MIN_USED_SECONDS = 60;
/** Quantos dias recentes a ficha mostra. */
export const RECENT_DAYS = 14;

export type UsageSummary = {
  /** Últimos dias com registro, do mais antigo para o mais novo. */
  days: { day: string; minutes: number }[];
  todayMinutes: number;
  /** Média de minutos nos dias em que a criança entrou. Nula se nunca entrou. */
  averageMinutes: number | null;
  daysUsed: number;
  limitMinutes: number;
  /** true quando a direção escolheu um limite diferente do padrão. */
  customLimit: boolean;
};

const toMinutes = (seconds: number) => Math.round(seconds / 60);

/** Minutos médios nos dias de uso (função pura, também usada nos relatórios da turma). */
export function averageUsedMinutes(rows: { seconds: number }[]): number | null {
  const used = rows.filter((r) => r.seconds >= MIN_USED_SECONDS);
  if (used.length === 0) return null;
  return Math.round(used.reduce((n, r) => n + r.seconds, 0) / used.length / 60);
}

export function summarizeUsage(
  rows: { day: string; seconds: number }[],
  today: string,
  dailyLimitMinutes: number | null,
): UsageSummary {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const used = sorted.filter((r) => r.seconds >= MIN_USED_SECONDS);
  const limitMinutes = dailyLimitMinutes ?? DAILY_LIMIT_SECONDS / 60;
  return {
    days: sorted.slice(-RECENT_DAYS).map((r) => ({ day: r.day, minutes: toMinutes(r.seconds) })),
    todayMinutes: toMinutes(sorted.find((r) => r.day === today)?.seconds ?? 0),
    averageMinutes: averageUsedMinutes(sorted),
    daysUsed: used.length,
    limitMinutes,
    customLimit: dailyLimitMinutes !== null,
  };
}

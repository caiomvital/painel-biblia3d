import { prisma } from "@/lib/prisma";
import { brazilDay } from "@/lib/kids-service";

/** Tempo máximo de uso do painel por aluno em um dia (horário de Recife). */
export const DAILY_LIMIT_SECONDS = 2 * 60 * 60;
/** Quando faltarem 30 minutos o aluno é avisado. */
export const WARN_REMAINING_SECONDS = 30 * 60;
/** O painel fecha às 21h e volta às 6h (horário de Recife). */
export const CURFEW_START_HOUR = 21;
export const CURFEW_END_HOUR = 6;
/** Intervalo entre os avisos do navegador; se passar disso sem aviso, o tempo parado não conta. */
export const PING_GAP_LIMIT_SECONDS = 120;

/** Hora cheia (0-23) em Recife (UTC-3, sem horário de verão). */
export function recifeHour(now = new Date()): number {
  return new Date(now.getTime() - 3 * 3600 * 1000).getUTCHours();
}

export function inCurfew(now = new Date()): boolean {
  const h = recifeHour(now);
  return h >= CURFEW_START_HOUR || h < CURFEW_END_HOUR;
}

export type UsageStatus = {
  usedSeconds: number;
  remainingSeconds: number;
  warn: boolean;
  blocked: boolean;
  reason: "curfew" | "limit" | null;
  message: string;
};

export function usageStatus(usedSeconds: number, now = new Date()): UsageStatus {
  const remainingSeconds = Math.max(0, DAILY_LIMIT_SECONDS - usedSeconds);
  if (inCurfew(now))
    return {
      usedSeconds, remainingSeconds, warn: false, blocked: true, reason: "curfew",
      message: `O painel fecha às ${CURFEW_START_HOUR}h e abre de novo às ${CURFEW_END_HOUR}h da manhã. Até amanhã!`,
    };
  if (remainingSeconds <= 0)
    return {
      usedSeconds, remainingSeconds, warn: false, blocked: true, reason: "limit",
      message: "Você usou as 2 horas de hoje. Volte amanhã!",
    };
  // a noite chega antes do fim do tempo? avisa pelo que vier primeiro
  const untilCurfewSeconds = secondsUntilCurfew(now);
  const left = Math.min(remainingSeconds, untilCurfewSeconds);
  return {
    usedSeconds, remainingSeconds: left, warn: left <= WARN_REMAINING_SECONDS, blocked: false, reason: null,
    message: left <= WARN_REMAINING_SECONDS ? `Faltam ${Math.ceil(left / 60)} minutos por hoje.` : "",
  };
}

function secondsUntilCurfew(now: Date): number {
  const recife = new Date(now.getTime() - 3 * 3600 * 1000);
  const secondOfDay = recife.getUTCHours() * 3600 + recife.getUTCMinutes() * 60 + recife.getUTCSeconds();
  return CURFEW_START_HOUR * 3600 - secondOfDay;
}

export async function usedSecondsToday(studentId: string, now = new Date()): Promise<number> {
  const row = await prisma.studentDailyUsage.findUnique({
    where: { studentId_day: { studentId, day: brazilDay(now) } },
    select: { seconds: true },
  });
  return row?.seconds ?? 0;
}

/** Soma ao dia o tempo desde o último aviso (só se foi recente) e devolve o total usado hoje. */
export async function recordUsage(studentId: string, now = new Date()): Promise<number> {
  const day = brazilDay(now);
  const row = await prisma.studentDailyUsage.findUnique({ where: { studentId_day: { studentId, day } } });
  if (!row) {
    const created = await prisma.studentDailyUsage.upsert({
      where: { studentId_day: { studentId, day } },
      create: { studentId, day, seconds: 0, lastPingAt: now },
      update: {},
    });
    return created.seconds;
  }
  const gap = Math.floor((now.getTime() - row.lastPingAt.getTime()) / 1000);
  const add = gap > 0 && gap <= PING_GAP_LIMIT_SECONDS ? gap : 0;
  const updated = await prisma.studentDailyUsage.update({
    where: { id: row.id },
    data: { seconds: { increment: add }, lastPingAt: now },
  });
  return updated.seconds;
}

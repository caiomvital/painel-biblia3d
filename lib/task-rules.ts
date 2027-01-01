// Regras puras das tarefas de estudo (sem banco), para testar sem servidor.
export const TASK_MIN_MINUTES = 5;
export const TASK_MAX_MINUTES = 180;
export const TASK_MIN_COINS = 1;
export const TASK_MAX_COINS = 500;
/** Lacuna máxima entre dois avisos do navegador para o tempo ainda contar (igual ao limite de uso). */
export const TASK_PING_GAP_LIMIT_SECONDS = 120;

export type TaskInput = { title?: unknown; description?: unknown; minMinutes?: unknown; rewardCoins?: unknown; classId?: unknown };
export type ValidTask = { title: string; description: string | null; minMinutes: number; rewardCoins: number; classId: string | null };

export class TaskError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function validateTaskInput(input: TaskInput): ValidTask {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 3 || title.length > 80) throw new TaskError('Dê à tarefa um título de 3 a 80 letras.');
  const description = typeof input.description === 'string' && input.description.trim() ? input.description.trim() : null;
  if (description && description.length > 600) throw new TaskError('O texto da tarefa pode ter até 600 letras.');
  const minMinutes = Number(input.minMinutes);
  if (!Number.isInteger(minMinutes) || minMinutes < TASK_MIN_MINUTES || minMinutes > TASK_MAX_MINUTES)
    throw new TaskError(`O tempo de estudo deve ser de ${TASK_MIN_MINUTES} a ${TASK_MAX_MINUTES} minutos.`);
  const rewardCoins = Number(input.rewardCoins);
  if (!Number.isInteger(rewardCoins) || rewardCoins < TASK_MIN_COINS || rewardCoins > TASK_MAX_COINS)
    throw new TaskError(`A recompensa deve ser de ${TASK_MIN_COINS} a ${TASK_MAX_COINS} fichas.`);
  const classId = typeof input.classId === 'string' && input.classId ? input.classId : null;
  return { title, description, minMinutes, rewardCoins, classId };
}

/** Segundos a somar num aviso: só conta se o aviso anterior foi recente. Nunca negativo. */
export function secondsToAdd(lastPingAt: Date | null, now: Date): number {
  if (!lastPingAt) return 0;
  const gap = Math.floor((now.getTime() - lastPingAt.getTime()) / 1000);
  return gap > 0 && gap <= TASK_PING_GAP_LIMIT_SECONDS ? gap : 0;
}

export function studiedEnough(secondsStudied: number, minMinutes: number): boolean {
  return secondsStudied >= minMinutes * 60;
}

export const TASK_STATUS_LABEL: Record<string, string> = {
  TAKEN: 'Estudando',
  SUBMITTED: 'Esperando a equipe ver',
  APPROVED: 'Feita! Fichas recebidas',
  RETURNED: 'Precisa de mais um pouco',
};

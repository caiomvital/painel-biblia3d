export const buttonClass =
  "rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40";
import { readJson } from "@/lib/read-json";
export const primaryClass =
  "rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50";
export const dangerClass =
  "rounded-xl border border-rose-500/50 px-3 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/10 disabled:opacity-40";
export const fieldClass =
  "mt-1 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white";
export async function api(
  url: string,
  method?: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  const response = await fetch(url, {
    method,
    signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await readJson(response);
  if (!response.ok)
    throw new Error(json.error || "Não foi possível carregar os dados.");
  return json;
}
export const statusLabel: Record<string, string> = {
  ACTIVE: "Ativa",
  FINISHED: "Encerrada",
  UPCOMING: "Em breve",
  COMPLETED: "Concluída",
  DROPPED: "Cancelada",
  PENDING: "Pendente",
  PRESENT: "Confirmada",
  ABSENT: "Falta registrada",
  EXCUSED: "Justificada",
  SCHEDULED: "Programada",
  IN_PROGRESS: "Em andamento",
  CANCELLED: "Cancelada",
};
export function dateLabel(date: string) {
  return new Date(date).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

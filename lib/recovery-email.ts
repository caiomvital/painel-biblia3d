/** Regras do e-mail de recuperação (função pura). */
export function normalizeRecoveryEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@<>,;:"()\[\]]+@[^\s@<>,;:"()\[\]]+\.[a-z]{2,}$/.test(email)) return null;
  if (/\.(local|invalid|test|example)$/.test(email)) return null;
  return email;
}
/** Só a equipe recupera senha por e-mail; aluno continua pedindo à direção. */
export const canRecoverByEmail = (role: string) => role === "PROFESSOR" || role === "DIRETOR" || role === "SECRETARIA";

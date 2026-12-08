import { createHash } from "node:crypto";
const windowMs = 10 * 60 * 1000,
  maximum = 10,
  capacity = 10000;
const attempts = new Map<string, { count: number; reset: number }>();
const key = (email: string) =>
  createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
export function takeLoginAttempt(email: string, now = Date.now()) {
  for (const [id, entry] of attempts)
    if (entry.reset <= now) attempts.delete(id);
  const id = key(email);
  let entry = attempts.get(id);
  if (!entry) {
    if (attempts.size >= capacity) return false;
    entry = { count: 0, reset: now + windowMs };
    attempts.set(id, entry);
  }
  if (entry.count >= maximum) return false;
  entry.count++;
  return true;
}
export function clearLoginAttempts(email: string) {
  attempts.delete(key(email));
}

// Limite por endereço de IP, só para tentativas que ERRARAM a senha: barra quem testa muitos logins
// (ex.: a senha inicial em vários telefones). O limite é alto porque uma escola inteira pode usar o mesmo Wi-Fi.
const ipMaximum = 60,
  ipCapacity = 20000;
const ipFailures = new Map<string, { count: number; reset: number }>();
export function ipBlocked(ip: string, now = Date.now()) {
  const entry = ipFailures.get(ip);
  if (!entry) return false;
  if (entry.reset <= now) {
    ipFailures.delete(ip);
    return false;
  }
  return entry.count >= ipMaximum;
}
export function recordIpFailure(ip: string, now = Date.now()) {
  if (!ip) return;
  let entry = ipFailures.get(ip);
  if (!entry || entry.reset <= now) {
    if (!entry && ipFailures.size >= ipCapacity) return;
    entry = { count: 0, reset: now + windowMs };
    ipFailures.set(ip, entry);
  }
  entry.count++;
}

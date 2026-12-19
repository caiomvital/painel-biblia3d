import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./prisma";
import { dropSessionCache, hashPassword } from "./auth";
import { isDemoEmail } from "./demo";
import { sendMail } from "./mailer";
import { operationalLog } from "./operational-log";
import { appOrigin } from "./production-config";
import { MAX_PASSWORD, MSG } from "./password-rules";
import { canRecoverByEmail } from "./recovery-email";
import { UserError } from "./user-error";

export const RESET_MINUTES = 30;
const INVALID = "Este link não vale mais. Peça um novo em “Esqueci minha senha”.";
const sha = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Manda o link para as contas da equipe que têm o login ou o e-mail de recuperação informado.
 * Não devolve nada: quem pediu não fica sabendo se a conta existe.
 */
export async function requestPasswordReset(identifier: string, fallbackOrigin: string) {
  const value = identifier.trim().toLowerCase();
  if (!value || value.length > 254) return;
  const users = await prisma.user.findMany({
    where: {
      deactivatedAt: null, recoveryEmail: { not: null }, role: { in: ["PROFESSOR", "DIRETOR", "SECRETARIA"] },
      OR: [{ email: value }, { recoveryEmail: value }],
    },
    select: { id: true, name: true, email: true, recoveryEmail: true, sessionVersion: true },
    take: 5,
  });
  // Em produção o endereço do link vem sempre de APP_URL, nunca do cabeçalho Host da requisição.
  const origin = appOrigin() ?? fallbackOrigin;
  for (const user of users) {
    if (isDemoEmail(user.email)) continue;
    const recent = await prisma.passwordResetToken.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
    if (recent >= 3) continue;
    const token = randomBytes(32).toString("base64url");
    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha(token), email: user.recoveryEmail!, sessionVersion: user.sessionVersion, expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000) },
    });
    // o token vai depois do "#": não aparece em registros do servidor
    await sendMail(user.recoveryEmail!, "Fuctura Kids: criar uma senha nova",
      `Olá, ${user.name}.\n\nRecebemos um pedido para criar uma senha nova para o login "${user.email}".\n\nAbra o link (vale ${RESET_MINUTES} minutos e só funciona uma vez):\n${origin}/redefinir#${token}\n\nSe não foi você, ignore este e-mail: sua senha continua a mesma.\n`);
  }
}

export async function resetPassword(token: unknown, password: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 200) throw new UserError(INVALID);
  if (typeof password !== "string" || password.length < 5) throw new UserError(MSG.short);
  if (password.length > MAX_PASSWORD) throw new UserError(MSG.long);
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: sha(token) },
    include: { user: { select: { id: true, name: true, email: true, role: true, recoveryEmail: true, sessionVersion: true, deactivatedAt: true } } },
  });
  const user = row?.user;
  if (!row || !user || row.usedAt || row.expiresAt < new Date() || user.deactivatedAt || !canRecoverByEmail(user.role)
    || user.sessionVersion !== row.sessionVersion || user.recoveryEmail !== row.email) throw new UserError(INVALID);
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    const changed = claimed.count && (await tx.user.updateMany({
      where: { id: user.id, sessionVersion: row.sessionVersion },
      data: { passwordHash, mustChangePassword: false, sessionVersion: { increment: 1 } },
    })).count;
    if (!changed) throw new UserError(INVALID);
    await tx.auditLog.create({ data: { actorId: user.id, actorName: user.name, action: "Senha redefinida por e-mail", entityId: user.id, summary: "Senha redefinida por link enviado ao e-mail de recuperação; sessões anteriores encerradas." } });
  });
  dropSessionCache(user.id);
  void sendMail(row.email, "Fuctura Kids: sua senha foi alterada",
    `Olá, ${user.name}.\n\nA senha do login "${user.email}" acabou de ser alterada.\nSe não foi você, avise a direção agora.\n`)
    .catch((e) => operationalLog("auth.reset.notice.failed", e));
  return { login: user.email };
}


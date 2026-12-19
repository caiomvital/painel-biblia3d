import { compare } from "bcryptjs";
import { prisma } from "./prisma";
import { canRecoverByEmail, normalizeRecoveryEmail } from "./recovery-email";
import { UserError } from "./user-error";

/** Texto vazio apaga; texto inválido é recusado. */
export function recoveryEmailInput(value: unknown): string | null {
  if (typeof value === "string" && !value.trim()) return null;
  const email = normalizeRecoveryEmail(value);
  if (!email) throw new UserError("Escreva um e-mail válido, como nome@gmail.com.");
  return email;
}

/** A própria pessoa muda o e-mail: pede a senha, porque quem controla o e-mail controla a conta. */
export async function setOwnRecoveryEmail(userId: string, value: unknown, currentPassword: unknown) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, role: true, passwordHash: true } });
  if (!canRecoverByEmail(user.role)) throw new UserError("Só a equipe cadastra e-mail de recuperação.");
  if (typeof currentPassword !== "string" || !(await compare(currentPassword, user.passwordHash))) throw new UserError("Senha atual incorreta.");
  const recoveryEmail = recoveryEmailInput(value);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { recoveryEmail } }),
    prisma.auditLog.create({ data: { actorId: userId, actorName: user.name, action: "E-mail de recuperação alterado", entityId: userId, summary: "E-mail de recuperação alterado pelo titular." } }),
  ]);
  return recoveryEmail;
}

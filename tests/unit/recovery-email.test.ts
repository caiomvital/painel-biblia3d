import { describe, expect, test } from "bun:test";
import { canRecoverByEmail, normalizeRecoveryEmail } from "@/lib/recovery-email";
import { mailConfigured } from "@/lib/mailer";

describe("e-mail de recuperação", () => {
  test("normaliza e aceita endereço comum", () => {
    expect(normalizeRecoveryEmail("  Nome.Sobrenome@Gmail.com ")).toBe("nome.sobrenome@gmail.com");
  });
  test("recusa login, endereço interno e tentativa de mandar para dois", () => {
    for (const bad of ["joao.professor", "aluno.819@biblia3d.local", "a@b.com,c@d.com", "a@b.com\nBcc: c@d.com", "a <a@b.com>", "", 42]) expect(normalizeRecoveryEmail(bad), String(bad)).toBeNull();
  });
  test("só a equipe", () => {
    expect(canRecoverByEmail("PROFESSOR")).toBe(true);
    expect(canRecoverByEmail("DIRETOR")).toBe(true);
    expect(canRecoverByEmail("ALUNO")).toBe(false);
  });
  test("sem SMTP fica desligado", () => {
    expect(mailConfigured({})).toBe(false);
    expect(mailConfigured({ SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "p" })).toBe(true);
  });
});

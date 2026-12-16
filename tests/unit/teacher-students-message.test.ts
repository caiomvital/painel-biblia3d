import { describe, expect, test } from "bun:test";
import { alreadyRegisteredMessage } from "../../lib/already-registered";

describe("alreadyRegisteredMessage", () => {
  test("diz a turma onde o aluno já está", () => {
    const m = alreadyRegisteredMessage(false, ["BL 2026 08h30 Sab"]);
    expect(m).toContain("turma BL 2026 08h30 Sab");
    expect(m).toContain("direção");
  });
  test("aluno desativado pede reativação", () => {
    expect(alreadyRegisteredMessage(true, [])).toContain("desativado");
  });
  test("sem turma pede matrícula", () => {
    expect(alreadyRegisteredMessage(false, [])).toContain("sem turma");
  });
});

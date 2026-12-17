import { describe, expect, test } from "bun:test";
import { formatPhone, rosterChecks } from "../../lib/roster-check";

const ok = (name: string, phone: string, classes: string[]) => ({ name, phone, classes, inAcademy: true });
const teacher = (name: string) => ({ name, teacherName: "Prof", teacherActive: true });

describe("rosterChecks", () => {
  test("sem problemas devolve lista vazia", () => {
    expect(rosterChecks([ok("Ana Lima", "81999990001", ["8h30"]), ok("Bia Lima", "81999990001", ["8h30"])], [teacher("8h30")])).toEqual([]);
  });
  test("irmãos com o mesmo telefone e nomes diferentes não são alerta", () => {
    expect(rosterChecks([ok("André Lima", "81989233486", ["Ter"]), ok("Miguel Lima", "81989233486", ["Ter"])], [teacher("Ter")])).toEqual([]);
  });
  test("aluno em duas turmas", () => {
    const r = rosterChecks([ok("Caio", "81999990002", ["10h30", "8h30"])], [teacher("10h30"), teacher("8h30")]);
    expect(r).toEqual([["Aluno em mais de uma turma", "Caio", "10h30 + 8h30"]]);
  });
  test("aluno sem turma e fora da turma geral", () => {
    const r = rosterChecks([{ name: "Davi", phone: "81999990003", classes: [], inAcademy: false }], []);
    expect(r.map((x) => x[0])).toEqual(["Aluno sem turma", "Aluno fora da turma geral"]);
  });
  test("nome repetido ignora caixa e acento", () => {
    const r = rosterChecks([ok("Júlia Leão", "8196720134", ["8h30"]), ok("JULIA LEAO", "81996340016", ["8h30"])], [teacher("8h30")]);
    expect(r).toHaveLength(1);
    expect(r[0][0]).toBe("Nome repetido");
    expect(r[0][2]).toContain("(81) 99634-0016");
  });
  test("nome de teste", () => {
    expect(rosterChecks([ok("teste", "8100000000", ["Bíblia 3D"])], [teacher("Bíblia 3D")])[0][0]).toBe("Nome parece de teste");
  });
  test("turma sem professor ou com professor desativado", () => {
    const r = rosterChecks([], [{ name: "13h30", teacherName: "Junior", teacherActive: false }, { name: "15h30", teacherName: null, teacherActive: true }]);
    expect(r.map((x) => x[0])).toEqual(["Turma com professor desativado", "Turma sem professor"]);
  });
});

describe("formatPhone", () => {
  test("formata com 11, com 10 e sem dígitos", () => {
    expect(formatPhone("81988780691")).toBe("(81) 98878-0691");
    expect(formatPhone("8196720134")).toBe("(81) 9672-0134");
    expect(formatPhone(null)).toBe("—");
  });
});

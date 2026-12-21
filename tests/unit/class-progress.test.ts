import { describe, expect, test } from "bun:test";
import { meanOf, parsePeriod } from "@/lib/class-progress";

describe("gráficos da turma", () => {
  test("média ignora alunos sem a medida", () => {
    expect(meanOf([])).toBeNull();
    expect(meanOf([null, null])).toBeNull();
    expect(meanOf([80, null, 100])).toBe(90);
    expect(meanOf([7, 8, 8])).toBe(7.7);
  });
  test("período padrão é de 90 dias até hoje", () => {
    const p = parsePeriod("", "", new Date("2026-12-21T15:00:00Z"));
    expect(p.to).toBe("2026-12-21");
    expect(p.from).toBe("2026-09-22");
  });
  test("período inválido é recusado", () => {
    expect(() => parsePeriod("2026-02-31", "2026-03-01")).toThrow();
    expect(() => parsePeriod("2026-05-02", "2026-05-01")).toThrow("depois do fim");
    expect(() => parsePeriod("2020-01-01", "2026-01-01")).toThrow("longo");
    expect(() => parsePeriod("abc", "2026-01-01")).toThrow();
  });
});

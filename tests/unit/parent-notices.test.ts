import { describe, expect, test } from "bun:test";
import { LIMITS, cleanItems, cleanTitle } from "@/lib/parent-notices";

describe("Área dos pais: limpeza dos textos", () => {
  test("um tópico por linha; tira vazios, marcadores e repetidos", () => {
    expect(cleanItems("- Participativo\n\n• Aprende rápido\nParticipativo\n  * Criativo  ", 6)).toEqual(["Participativo", "Aprende rápido", "Criativo"]);
  });
  test("aceita lista pronta e ignora o que não é texto", () => {
    expect(cleanItems(["Boa evolução", 3, null, "  "], 6)).toEqual(["Boa evolução"]);
    expect(cleanItems(undefined, 6)).toEqual([]);
    expect(cleanItems(42, 6)).toEqual([]);
  });
  test("respeita quantidade e tamanho máximos", () => {
    const many = Array.from({ length: 20 }, (_, i) => `Tópico ${i}`).join("\n");
    expect(cleanItems(many, LIMITS.evaluationItems)).toHaveLength(LIMITS.evaluationItems);
    expect(cleanItems("x".repeat(500), 6)[0]).toHaveLength(LIMITS.itemChars);
  });
  test("título: espaços normalizados e limitado", () => {
    expect(cleanTitle("  Curso   de  Godot ")).toBe("Curso de Godot");
    expect(cleanTitle("y".repeat(200))).toHaveLength(LIMITS.titleChars);
    expect(cleanTitle(null)).toBe("");
  });
});

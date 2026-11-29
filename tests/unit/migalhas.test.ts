import { describe, expect, test } from "bun:test";
import { KONAMI, bibleFact, binaryLetter, createSequenceMatcher, dailyGreeting, hasMagicWord, isBirthday, isLessonToday, localDay } from "@/lib/migalhas";

describe("migalhinhas", () => {
  test("curiosidade para nome da Bíblia, com ou sem acento e sobrenome", () => {
    expect(bibleFact("Davi")).toContain("harpa");
    expect(bibleFact("NOÉ Silva")).toContain("arca");
    expect(bibleFact("Bernardo")).toBeNull();
    expect(bibleFact("")).toBeNull();
    expect(bibleFact(null)).toBeNull();
  });
  test("binário de 8 bits vira letra", () => {
    expect(binaryLetter("01001000")).toBe("H");
    expect(binaryLetter(" 01100001 ")).toBe("a");
    expect(binaryLetter("0100100")).toBeNull();
    expect(binaryLetter("00000001")).toBeNull();
    expect(binaryLetter("abc")).toBeNull();
  });
  test("palavras mágicas", () => {
    expect(hasMagicWord("Amém!")).toBe(true);
    expect(hasMagicWord("amem")).toBe(true);
    expect(hasMagicWord("meu LOFI")).toBe(true);
    expect(hasMagicWord("oi")).toBe(false);
  });
  test("aniversário e dia de aula usam a data local", () => {
    const now = new Date(2026, 10, 28, 9, 0);
    expect(localDay(now)).toBe("2026-11-28");
    expect(isBirthday("2016-11-28", now)).toBe(true);
    expect(isBirthday("2016-11-29", now)).toBe(false);
    expect(isBirthday(null, now)).toBe(false);
    expect(isLessonToday("2026-11-28", now)).toBe(true);
    expect(isLessonToday("2026-11-27", now)).toBe(false);
  });
  test("cumprimento muda com a hora", () => {
    expect(dailyGreeting("Ana", new Date(2026, 10, 28, 8))).toStartWith("Bom dia, Ana!");
    expect(dailyGreeting("Ana", new Date(2026, 10, 28, 15))).toStartWith("Boa tarde, Ana!");
    expect(dailyGreeting("Ana", new Date(2026, 10, 28, 20))).toStartWith("Boa noite, Ana!");
  });
  test("Konami: só a sequência certa, na ordem", () => {
    const press = createSequenceMatcher(KONAMI);
    expect(KONAMI.slice(0, -1).map(press).some(Boolean)).toBe(false);
    expect(press("A")).toBe(true); // maiúscula também vale
    const again = createSequenceMatcher(KONAMI);
    const wrong = ["ArrowUp", "ArrowUp", "ArrowUp", "ArrowDown", "b", "a"];
    expect(wrong.map(again).some(Boolean)).toBe(false);
    // errar no meio e recomeçar logo em seguida ainda funciona
    const retry = createSequenceMatcher(KONAMI);
    expect(["ArrowUp", "x", ...KONAMI].map(retry).filter(Boolean).length).toBe(1);
  });
});

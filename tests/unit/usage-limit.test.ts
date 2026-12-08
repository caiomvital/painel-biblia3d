import { describe, expect, test } from "bun:test";
import { inCurfew, usageStatus, DAILY_LIMIT_SECONDS } from "@/lib/usage-limit";

// Recife = UTC-3: 10h em Recife = 13h UTC
const at = (recifeHour: number, min = 0) => new Date(Date.UTC(2026, 11, 8, recifeHour + 3, min));

describe("limite de uso do aluno", () => {
  test("horário-limite: fechado das 21h às 6h", () => {
    expect(inCurfew(at(20, 59))).toBe(false);
    expect(inCurfew(at(21, 0))).toBe(true);
    expect(inCurfew(at(3))).toBe(true);
    expect(inCurfew(at(6, 0))).toBe(false);
  });
  test("tempo de sobra: sem aviso, sem bloqueio", () => {
    const s = usageStatus(30 * 60, at(10));
    expect(s.blocked).toBe(false);
    expect(s.warn).toBe(false);
  });
  test("faltando 30 minutos avisa", () => {
    const s = usageStatus(DAILY_LIMIT_SECONDS - 30 * 60, at(10));
    expect(s.warn).toBe(true);
    expect(s.remainingSeconds).toBe(30 * 60);
    expect(s.message).toContain("30 minutos");
  });
  test("2 horas usadas bloqueia", () => {
    const s = usageStatus(DAILY_LIMIT_SECONDS, at(10));
    expect(s.blocked).toBe(true);
    expect(s.reason).toBe("limit");
  });
  test("depois das 21h bloqueia mesmo com tempo de sobra", () => {
    const s = usageStatus(0, at(21, 5));
    expect(s.blocked).toBe(true);
    expect(s.reason).toBe("curfew");
  });
  test("perto das 21h o aviso vem pelo que acabar primeiro", () => {
    const s = usageStatus(0, at(20, 40));
    expect(s.warn).toBe(true);
    expect(s.remainingSeconds).toBe(20 * 60);
  });
});

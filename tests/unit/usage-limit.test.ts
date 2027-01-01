import { describe, expect, test } from "bun:test";
import { inCurfew, usageStatus, limitLabel, DAILY_LIMIT_SECONDS } from "@/lib/usage-limit";
import { summarizeUsage, averageUsedMinutes } from "@/lib/usage-report";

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

describe("limite de uso ajustado por aluno", () => {
  test("limite menor bloqueia mais cedo e a mensagem usa o limite do aluno", () => {
    const s = usageStatus(45 * 60, at(10), 45 * 60);
    expect(s.blocked).toBe(true);
    expect(s.reason).toBe("limit");
    expect(s.message).toContain("45 minutos");
  });
  test("limite maior deixa passar o que o padrão bloquearia", () => {
    const s = usageStatus(DAILY_LIMIT_SECONDS, at(10), 3 * 60 * 60);
    expect(s.blocked).toBe(false);
    expect(s.remainingSeconds).toBe(60 * 60);
  });
  test("sem limite informado vale o padrão de 2 horas", () => {
    expect(usageStatus(DAILY_LIMIT_SECONDS - 1, at(10)).blocked).toBe(false);
    expect(usageStatus(DAILY_LIMIT_SECONDS, at(10)).message).toContain("2 horas");
  });
  test("texto do limite", () => {
    expect(limitLabel(2 * 3600)).toBe("2 horas");
    expect(limitLabel(3600)).toBe("1 hora");
    expect(limitLabel(90 * 60)).toBe("1 hora e 30 minutos");
    expect(limitLabel(45 * 60)).toBe("45 minutos");
  });
});

describe("resumo do tempo de uso", () => {
  const rows = [
    { day: "2026-12-28", seconds: 30 * 60 },
    { day: "2026-12-29", seconds: 20 }, // clique rápido: não conta como dia de uso
    { day: "2026-12-30", seconds: 50 * 60 },
    { day: "2026-12-31", seconds: 42 * 60 },
  ];
  test("hoje, média só dos dias de uso e dias usados", () => {
    const u = summarizeUsage(rows, "2026-12-31", null);
    expect(u.todayMinutes).toBe(42);
    expect(u.daysUsed).toBe(3);
    expect(u.averageMinutes).toBe(41); // (30+50+42)/3
    expect(u.limitMinutes).toBe(120);
    expect(u.customLimit).toBe(false);
  });
  test("mostra só os 14 dias mais recentes, do mais antigo para o mais novo", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, seconds: 600 }));
    const u = summarizeUsage(many, "2026-12-20", 60);
    expect(u.days).toHaveLength(14);
    expect(u.days[0].day).toBe("2026-12-07");
    expect(u.days[13].day).toBe("2026-12-20");
    expect(u.limitMinutes).toBe(60);
    expect(u.customLimit).toBe(true);
  });
  test("quem nunca entrou fica sem média", () => {
    const u = summarizeUsage([], "2026-12-31", null);
    expect(u.averageMinutes).toBeNull();
    expect(u.todayMinutes).toBe(0);
    expect(averageUsedMinutes([{ seconds: 10 }])).toBeNull();
  });
});


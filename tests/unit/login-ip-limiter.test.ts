import { describe, expect, test } from "bun:test";
import { ipBlocked, recordIpFailure } from "@/lib/login-limiter";

describe("limite de erros de login por IP", () => {
  test("bloqueia depois de 60 erros e libera depois de 10 minutos", () => {
    const ip = "203.0.113.9";
    const t0 = 1_000_000;
    for (let i = 0; i < 59; i++) recordIpFailure(ip, t0);
    expect(ipBlocked(ip, t0)).toBe(false);
    recordIpFailure(ip, t0);
    expect(ipBlocked(ip, t0)).toBe(true);
    expect(ipBlocked(ip, t0 + 10 * 60 * 1000 + 1)).toBe(false);
  });
  test("IP vazio é ignorado e outro IP não é afetado", () => {
    recordIpFailure("");
    expect(ipBlocked("198.51.100.1")).toBe(false);
  });
});

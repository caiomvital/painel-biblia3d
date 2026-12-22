import { describe, expect, test } from "bun:test";
import { attendanceRate, average, weekStart } from "@/lib/student-progress";

describe("ficha de progresso do aluno", () => {
  test("a semana começa na segunda-feira", () => {
    expect(weekStart("2026-12-21")).toBe("2026-12-21"); // segunda
    expect(weekStart("2026-12-26")).toBe("2026-12-21"); // sábado
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // domingo
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
  });
  test("frequência conta só aulas com chamada feita", () => {
    expect(attendanceRate([])).toBeNull();
    expect(attendanceRate([{ status: "PENDING" }])).toBeNull();
    expect(attendanceRate([{ status: "PRESENT" }, { status: "ABSENT" }, { status: "PENDING" }])).toBe(50);
    expect(attendanceRate([{ status: "PRESENT" }, { status: "PRESENT" }, { status: "EXCUSED" }])).toBe(67);
  });
  test("média de notas com uma casa e sem notas = nulo", () => {
    expect(average([])).toBeNull();
    expect(average([10, 7, 8])).toBe(8.3);
    expect(average([6])).toBe(6);
  });
});
